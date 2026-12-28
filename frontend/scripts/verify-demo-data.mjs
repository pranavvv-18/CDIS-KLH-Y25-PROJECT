/**
 * Checks the demo data and the mock services without a browser or a backend.
 * Run with: npm run verify
 */
import assert from 'node:assert/strict'
import { createServer } from 'vite'

class MemoryStorage {
  #m = new Map()
  getItem = (k) => this.#m.get(k) ?? null
  setItem = (k, v) => void this.#m.set(k, String(v))
  removeItem = (k) => void this.#m.delete(k)
}
globalThis.window = { localStorage: new MemoryStorage(), sessionStorage: new MemoryStorage() }

// Skip simulated latency.
const realTimeout = globalThis.setTimeout
const vite = await createServer({ mode: 'mock', cacheDir: 'node_modules/.vite-verify', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const { api } = await vite.ssrLoadModule('/src/services/index.ts')
const { getDb } = await vite.ssrLoadModule('/src/mocks/db.ts')
const life = await vite.ssrLoadModule('/src/lib/lifecycle.ts')
const { DEMO_PASSWORD } = await vite.ssrLoadModule('/src/mocks/seed-data.ts')
const { GRIEVANCE_STATUSES, PRIORITIES } = await vite.ssrLoadModule('/src/types/index.ts')
globalThis.setTimeout = (fn, _ms, ...a) => realTimeout(fn, 0, ...a)

let passed = 0
const failures = []
async function check(name, fn) {
  try {
    await fn()
    passed++
    console.log(`  ok    ${name}`)
  } catch (err) {
    failures.push(name)
    console.log(`  FAIL  ${name}\n        ${err.message.split('\n').slice(0, 6).join('\n        ')}`)
  }
}
const as = (role) => api.auth.signInAsDemoRole(role)
const asUser = (id) => api.auth.login({ email: getDb().users.find((u) => u.id === id).email, password: DEMO_PASSWORD, rememberMe: false })
const rejects = (p, status) => assert.rejects(p, (e) => (assert.equal(e.status, status, e.message), true))
const everything = { page: 1, pageSize: 1000 }
const LONG = 'A clear written explanation for this step.'

console.log('\nSample data')
const db = getDb()
await check('90 grievances with unique references and ids', () => {
  assert.equal(db.grievances.length, 90)
  assert.equal(new Set(db.grievances.map((g) => g.reference)).size, 90)
  assert.equal(new Set(db.grievances.map((g) => g.id)).size, 90)
})
await check('11 departments, 5 locations and 11 categories', () => assert.deepEqual([db.departments.length, db.locations.length, db.categories.length], [11, 5, 11]))
await check('every status and priority is represented', () => {
  for (const s of GRIEVANCE_STATUSES) assert.ok(db.grievances.some((g) => g.status === s), s)
  for (const p of PRIORITIES) assert.ok(db.grievances.some((g) => g.priority === p), p)
})
await check('every reference points to a real record', () => {
  const ids = (k) => new Set(db[k].map((x) => x.id))
  const [users, deps, locs, cats] = [ids('users'), ids('departments'), ids('locations'), ids('categories')]
  for (const g of db.grievances) {
    assert.ok(users.has(g.employeeId) && deps.has(g.departmentId) && locs.has(g.locationId) && cats.has(g.categoryId), g.reference)
    if (g.handlerId) assert.equal(db.users.find((u) => u.id === g.handlerId)?.role, 'handler', g.reference)
  }
})
await check('status equals the last status in the timeline, reached by allowed transitions only', () => {
  for (const g of db.grievances) {
    const steps = g.timeline.filter((e) => e.toStatus)
    assert.equal(steps.at(-1).toStatus, g.status, g.reference)
    let from = null
    for (const e of steps) {
      if (from && e.toStatus !== from) assert.ok(life.canTransition(from, e.toStatus), `${g.reference}: ${from} to ${e.toStatus}`)
      from = e.toStatus
    }
  }
})
await check('timelines run forwards in time and never into the future', () => {
  for (const g of db.grievances) {
    const at = g.timeline.map((e) => e.at)
    assert.deepEqual(at, [...at].sort(), g.reference)
    assert.ok(at.at(-1) <= new Date().toISOString(), `${g.reference} ${at.at(-1)}`)
  }
})
await check('handler, resolution and rejection match the status', () => {
  for (const g of db.grievances) {
    if (['SUBMITTED', 'UNDER_REVIEW'].includes(g.status)) assert.equal(g.handlerId, null, g.reference)
    if (['ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'ESCALATED', 'RESOLVED', 'CLOSED'].includes(g.status)) assert.ok(g.handlerId, g.reference)
    if (['RESOLVED', 'CLOSED'].includes(g.status)) assert.ok(g.resolution && g.resolvedAt, g.reference)
    assert.equal(g.status === 'REJECTED', !!g.rejectionReason, g.reference)
    assert.equal(g.status === 'PENDING_EMPLOYEE', !!g.infoRequest, g.reference)
    assert.equal(g.status === 'ESCALATED', !!g.escalation, g.reference)
  }
})
await check('only fictional .example email addresses', () => assert.ok(db.users.every((u) => u.email.endsWith('@ael-demo.example'))))

console.log('\nFigures match the lists')
await as('admin')
const t = await api.analytics.myTotals()
const count = async (p) => (await api.grievances.list({ ...everything, ...p })).total
await check('dashboard totals equal the filtered lists they link to', async () => {
  assert.equal(t.total, await count({}))
  assert.equal(t.open, await count({ status: 'open' }))
  assert.equal(t.overdue, await count({ status: 'open', overdue: true }))
  assert.equal(t.unassigned, await count({ status: 'awaiting_assignment' }))
  assert.equal(t.escalated, await count({ status: 'ESCALATED' }))
  assert.equal(t.resolved, await count({ status: 'completed' }))
  assert.equal(t.open + t.resolved + t.rejected, t.total)
  for (const s of GRIEVANCE_STATUSES) assert.equal(t.byStatus[s], await count({ status: s }), s)
})
await check('department, category and priority breakdowns add up', async () => {
  const d = await api.analytics.dashboard()
  const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0)
  for (const rows of [d.byDepartment, d.byCategory]) {
    assert.equal(sum(rows, 'total'), t.total)
    assert.equal(sum(rows, 'open'), t.open)
    assert.equal(sum(rows, 'overdue'), t.overdue)
  }
  assert.equal(Object.values(d.openByPriority).reduce((a, b) => a + b), t.open)
  for (const r of d.byDepartment) assert.equal(r.total, await count({ departmentId: r.id }), r.name)
})
await check('handler workload adds up to all assigned open grievances', async () => {
  const w = await api.assignments.workload()
  assert.equal(w.reduce((a, x) => a + x.open, 0), t.open - t.unassigned)
})
await check('a one-year report covers every grievance and its trend agrees', async () => {
  const now = new Date()
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const r = await api.analytics.report({ from: iso(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())), to: iso(now) })
  assert.equal(r.totals.total, t.total)
  assert.equal(r.trend.reduce((a, b) => a + b.submitted, 0), t.total)
  assert.ok(r.avgResolutionDays > 0 && r.onTimeRate > 0 && r.onTimeRate <= 1)
  for (const k of ['byDepartment', 'byCategory', 'byLocation', 'byHandler']) assert.equal(r[k].reduce((a, b) => a + b.total, 0), t.total, k)
})

console.log('\nSearch, filter, sort and pages')
await check('search finds a grievance by reference', async () => {
  const { items, total } = await api.grievances.list({ search: db.grievances[0].reference })
  assert.equal(total, 1)
  assert.equal(items[0].id, db.grievances[0].id)
})
await check('priority sorts in both directions', async () => {
  const rank = async (direction) => (await api.grievances.list({ ...everything, sort: 'priority', direction })).items.map((g) => PRIORITIES.indexOf(g.priority))
  const up = await rank('asc')
  assert.deepEqual(up, [...up].sort((a, b) => a - b))
  const down = await rank('desc')
  assert.deepEqual(down, [...down].sort((a, b) => b - a))
})
await check('pages do not overlap or skip', async () => {
  const seen = []
  for (let page = 1; page <= 9; page++) seen.push(...(await api.grievances.list({ page, pageSize: 10 })).items.map((g) => g.id))
  assert.equal(new Set(seen).size, 90)
})

console.log('\nPermissions')
await check('each employee sees only their own grievances, with no internal text', async () => {
  for (const u of db.users.filter((x) => x.role === 'employee' && x.isActive)) {
    await asUser(u.id)
    const { items, total } = await api.grievances.list(everything)
    assert.equal(total, db.grievances.filter((g) => g.employeeId === u.id).length)
    for (const row of items) {
      const g = await api.grievances.get(row.id)
      assert.equal(g.employee.id, u.id)
      assert.ok(g.timeline.every((e) => e.visibility === 'PUBLIC' && e.internalNote === null), g.reference)
      if (g.escalation) assert.equal(g.escalation.reason, null)
    }
  }
})
await check('handlers see only their assignments, and never a confidential name', async () => {
  for (const u of db.users.filter((x) => x.role === 'handler' && x.isActive)) {
    await asUser(u.id)
    for (const row of (await api.grievances.list(everything)).items) {
      const g = await api.grievances.get(row.id)
      assert.equal(g.handler.id, u.id)
      if (!g.isConfidential) continue
      const owner = db.users.find((x) => x.id === db.grievances.find((y) => y.id === g.id).employeeId)
      const sent = JSON.stringify([g, await api.notifications.list()])
      assert.ok(!sent.includes(owner.fullName) && !sent.includes(owner.id) && !sent.includes(owner.employeeCode), `${g.reference} reveals ${owner.fullName}`)
      assert.equal((await api.grievances.list({ search: owner.fullName })).items.some((x) => x.id === g.id), false)
    }
  }
})
await check('someone else\'s grievance looks like a missing one', async () => {
  const { user } = await as('employee')
  await rejects(api.grievances.get(db.grievances.find((g) => g.employeeId !== user.id).id), 404)
})
await check('employees and handlers cannot use administrator services', async () => {
  for (const role of ['employee', 'handler']) {
    await as(role)
    await rejects(api.analytics.dashboard(), 403)
    await rejects(api.assignments.workload(), 403)
    await rejects(api.users.list({}), 403)
    await rejects(api.categories.create({ name: 'Test', description: '', responsibleDepartmentId: null, isActive: true }), 403)
  }
})
await check('signed-out calls are refused', async () => {
  await api.auth.logout()
  await rejects(api.grievances.list({}), 401)
})

console.log('\nWorkflow')
const handlerId = 'u-hdl-1'
const file = (name, type, size) => new File([new Uint8Array(size)], name, { type })
let id
await check('employee submits with an attachment', async () => {
  const { user } = await as('employee')
  const g = await api.grievances.create({ title: 'Verification grievance', categoryId: db.categories[0].id, departmentId: user.departmentId, locationId: user.locationId, description: 'Created by the verification script to test the workflow.', priority: 'LOW', isConfidential: false, attachments: [file('photo.png', 'image/png', 100)] })
  id = g.id
  assert.equal(g.status, 'SUBMITTED')
  assert.equal(g.attachments.length, 1)
  await rejects(api.grievances.act(id, { type: 'START_REVIEW' }), 403)
})
await check('unsupported and oversized files are refused', async () => {
  const base = { title: 'Another grievance', categoryId: db.categories[0].id, departmentId: db.departments[0].id, locationId: db.locations[0].id, description: 'Created by the verification script.', priority: 'LOW', isConfidential: false }
  await rejects(api.grievances.create({ ...base, attachments: [file('a.exe', 'application/x-msdownload', 10)] }), 422)
  await rejects(api.grievances.create({ ...base, attachments: [file('a.png', 'image/png', 6 * 1024 * 1024)] }), 422)
})
await check('administrator is notified, reviews, sets priority and assigns', async () => {
  await as('admin')
  assert.ok((await api.notifications.list()).some((n) => n.grievanceId === id && !n.isRead))
  await assert.rejects(api.grievances.act(id, { type: 'RESOLVE', summary: LONG, actionTaken: LONG }))
  assert.equal((await api.grievances.act(id, { type: 'START_REVIEW' })).status, 'UNDER_REVIEW')
  await assert.rejects(api.grievances.act(id, { type: 'REJECT', reason: 'No' }))
  const before = (await api.grievances.get(id)).dueAt
  assert.ok((await api.grievances.setPriority(id, 'HIGH')).dueAt < before)
  assert.equal((await api.assignments.assign(id, { handlerId, note: 'Internal note text' })).status, 'ASSIGNED')
})
await check('handler starts, asks, and the employee answers', async () => {
  await as('handler')
  assert.equal((await api.grievances.act(id, { type: 'START_WORK' })).status, 'IN_PROGRESS')
  assert.equal((await api.grievances.act(id, { type: 'REQUEST_INFO', question: 'Which machine was affected?' })).status, 'PENDING_EMPLOYEE')
  await assert.rejects(api.grievances.act(id, { type: 'RESOLVE', summary: LONG, actionTaken: LONG }))
  await as('employee')
  assert.ok((await api.notifications.list()).some((n) => n.grievanceId === id && n.type === 'INFO_REQUESTED'))
  const g = await api.grievances.act(id, { type: 'PROVIDE_INFO', message: 'Machine number four.', attachments: [file('note.pdf', 'application/pdf', 50)] })
  assert.equal(g.status, 'IN_PROGRESS')
  assert.equal(g.attachments.length, 2)
  assert.ok(!JSON.stringify(g).includes('Internal note text'))
})
await check('internal remarks stay internal, updates reach the employee', async () => {
  await as('handler')
  await api.grievances.addRemark(id, { body: 'Hidden remark', visibility: 'INTERNAL' })
  await api.grievances.addRemark(id, { body: 'Visible update', visibility: 'PUBLIC' })
  await as('employee')
  const text = JSON.stringify([await api.grievances.get(id), await api.notifications.list(), await api.analytics.activity(50)])
  assert.ok(text.includes('Visible update') && !text.includes('Hidden remark'))
})
await check('escalate, block the handler, return with direction', async () => {
  await as('handler')
  assert.equal((await api.grievances.act(id, { type: 'ESCALATE', authority: 'Plant management', reason: LONG })).status, 'ESCALATED')
  await assert.rejects(api.grievances.act(id, { type: 'RESOLVE', summary: LONG, actionTaken: LONG }))
  await as('admin')
  assert.equal((await api.grievances.act(id, { type: 'RETURN_ESCALATION', direction: LONG })).status, 'IN_PROGRESS')
})
await check('reassigning removes the old handler\'s access', async () => {
  const other = db.users.find((u) => u.role === 'handler' && u.isActive && u.id !== handlerId).id
  await as('admin')
  assert.equal((await api.assignments.assign(id, { handlerId: other, note: null })).status, 'ASSIGNED')
  await as('handler')
  await rejects(api.grievances.get(id), 404)
  await as('admin')
  await api.assignments.assign(id, { handlerId, note: null })
})
await check('resolve, reopen, resolve again and close', async () => {
  await as('handler')
  await api.grievances.act(id, { type: 'START_WORK' })
  await api.grievances.act(id, { type: 'RESOLVE', summary: LONG, actionTaken: LONG })
  await as('employee')
  const reopened = await api.grievances.act(id, { type: 'REOPEN', reason: LONG })
  assert.deepEqual([reopened.status, reopened.reopenCount], ['ASSIGNED', 1])
  await as('handler')
  await api.grievances.act(id, { type: 'START_WORK' })
  await api.grievances.act(id, { type: 'RESOLVE', summary: LONG, actionTaken: LONG })
  await as('employee')
  assert.equal((await api.grievances.act(id, { type: 'CLOSE', comment: null })).status, 'CLOSED')
  await assert.rejects(api.grievances.act(id, { type: 'REOPEN', reason: LONG }))
})
await check('every action follows the transition map', () => {
  // Assigning from Submitted is the one two-step action; the next check covers it.
  for (const [kind, a] of Object.entries(life.ACTIONS)) {
    for (const from of a.from) if (from !== a.to && !(kind === 'ASSIGN' && from === 'SUBMITTED')) assert.ok(life.canTransition(from, a.to), `${kind}: ${from} to ${a.to}`)
  }
})
await check('assigning straight from Submitted still records the review step', async () => {
  await as('admin')
  const g = (await api.grievances.list({ status: 'SUBMITTED' })).items[0]
  const after = await api.assignments.assign(g.id, { handlerId, note: null })
  const steps = after.timeline.filter((e) => e.toStatus).map((e) => e.toStatus).sort()
  assert.deepEqual(steps, ['ASSIGNED', 'SUBMITTED', 'UNDER_REVIEW'])
})

console.log('\nAccounts and setup')
await check('a new employee can register, and cannot register twice', async () => {
  const req = { fullName: 'Test Person', email: 'test.person@ael-demo.example', employeeCode: 'DEMO-9999', designation: 'Tester', departmentId: db.departments[0].id, locationId: db.locations[0].id, password: 'testing123' }
  const s = await api.auth.register(req)
  assert.equal(s.user.role, 'employee')
  assert.equal((await api.analytics.myTotals()).total, 0)
  assert.ok(!('password' in s.user))
  await assert.rejects(api.auth.register(req))
})
await check('password reset changes the password', async () => {
  await api.auth.requestPasswordReset('test.person@ael-demo.example')
  await api.auth.confirmPasswordReset('test.person@ael-demo.example', 'changed456')
  await assert.rejects(api.auth.login({ email: 'test.person@ael-demo.example', password: 'testing123', rememberMe: false }))
  await api.auth.login({ email: 'test.person@ael-demo.example', password: 'changed456', rememberMe: false })
})
await check('a handler with open work cannot be deactivated or change role', async () => {
  await as('admin')
  await assert.rejects(api.users.setActive(handlerId, false))
  const { id: uid, isActive: _a, createdAt: _c, ...u } = (await api.users.list({})).find((x) => x.id === handlerId)
  await assert.rejects(api.users.update(uid, { ...u, role: 'employee' }))
})
await check('deactivating a category removes it from new submissions', async () => {
  const c = db.categories[1]
  await api.categories.update(c.id, { name: c.name, description: c.description, responsibleDepartmentId: c.responsibleDepartmentId, isActive: false })
  const { user } = await as('employee')
  await rejects(api.grievances.create({ title: 'Blocked category', categoryId: c.id, departmentId: user.departmentId, locationId: user.locationId, description: 'This category is inactive, so this must fail.', priority: 'LOW', isConfidential: false, attachments: [] }), 422)
})
await check('reset restores the original data', async () => {
  await api.demo.reset()
  assert.equal(getDb().grievances.length, 90)
})

await vite.close()
console.log(`\n${passed} passed, ${failures.length} failed\n`)
console.log('Totals in a fresh dataset:', JSON.stringify({ total: t.total, open: t.open, overdue: t.overdue, unassigned: t.unassigned, escalated: t.escalated, resolved: t.resolved, rejected: t.rejected, ...t.byStatus }))
process.exit(failures.length ? 1 : 0)
