/**
 * Central demonstration data. Everything here is fictional: the people, the
 * grievances and the handling arrangements. Departments and locations are
 * illustrative entries for a building-materials manufacturer. They are not
 * verified Aparna Enterprises departments, facilities or records.
 */
import type { Priority } from '@/types'

export const DEMO_PASSWORD = 'demo1234'

/** Accounts behind the labelled demo sign-in buttons and role switcher. */
export const DEMO_ACCOUNTS = { employee: 'u-emp-1', handler: 'u-hdl-1', admin: 'u-adm-1' } as const

export const SEED_DEPARTMENTS = [
  { id: 'd-hr', code: 'HR', name: 'Human Resources', description: 'Employee relations, attendance, leave and workplace conduct.' },
  { id: 'd-prod', code: 'PROD', name: 'Manufacturing & Production', description: 'Production lines for concrete, tiles, uPVC and aluminium products, including machine upkeep.' },
  { id: 'd-qc', code: 'QC', name: 'Quality Control', description: 'Material testing, inspection and calibration of test equipment.' },
  { id: 'd-wh', code: 'WH', name: 'Warehouse & Inventory', description: 'Raw material and finished goods storage, stock records and handling.' },
  { id: 'd-log', code: 'LOG', name: 'Logistics & Transportation', description: 'Dispatch, transit vehicles and employee transport arrangements.' },
  { id: 'd-sales', code: 'SALES', name: 'Sales & Marketing', description: 'Customer accounts, showrooms and channel partners.' },
  { id: 'd-proc', code: 'PROC', name: 'Procurement', description: 'Purchase of raw materials, spares and services.' },
  { id: 'd-fin', code: 'FIN', name: 'Finance & Accounts', description: 'Payroll, reimbursements and statutory deductions.' },
  { id: 'd-it', code: 'IT', name: 'IT & Systems', description: 'Networks, devices, business applications and access.' },
  { id: 'd-admin', code: 'ADMIN', name: 'Administration', description: 'Facilities, canteen, housekeeping and office services.' },
  { id: 'd-hse', code: 'HSE', name: 'Health, Safety & Environment', description: 'Hazard control, protective equipment and incident follow-up.' },
] as const

export const SEED_LOCATIONS = [
  { id: 'l-corp', name: 'Corporate Office — Hyderabad', description: 'Head office functions.' },
  { id: 'l-mfg', name: 'Manufacturing Facility', description: 'Production lines, testing laboratory and maintenance.' },
  { id: 'l-wh', name: 'Warehouse', description: 'Storage, loading and dispatch.' },
  { id: 'l-reg', name: 'Regional Office', description: 'Regional sales and administration.' },
  { id: 'l-sales', name: 'Sales Office', description: 'Showroom and customer-facing staff.' },
] as const

export const SEED_CATEGORIES = [
  { id: 'c-fac', name: 'Workplace Facilities', description: 'Canteen, drinking water, washrooms, lighting, seating and housekeeping.', responsibleDepartmentId: 'd-admin' },
  { id: 'c-equ', name: 'Equipment & Machinery', description: 'Faults, breakdowns and overdue maintenance of production or test equipment.', responsibleDepartmentId: 'd-prod' },
  { id: 'c-saf', name: 'Workplace Safety', description: 'Hazards, near misses, protective equipment and unsafe storage.', responsibleDepartmentId: 'd-hse' },
  { id: 'c-pay', name: 'Payroll & Compensation', description: 'Salary, overtime, deductions and reimbursements.', responsibleDepartmentId: 'd-fin' },
  { id: 'c-att', name: 'Attendance & Leave', description: 'Biometric records, leave balances and approvals.', responsibleDepartmentId: 'd-hr' },
  { id: 'c-shf', name: 'Workload & Shift Allocation', description: 'Rosters, consecutive shifts, rest days and staffing.', responsibleDepartmentId: 'd-hr' },
  { id: 'c-con', name: 'Workplace Conduct', description: 'Disrespectful behaviour, discrimination or harassment. You can ask for confidentiality.', responsibleDepartmentId: 'd-hr' },
  { id: 'c-trn', name: 'Transportation', description: 'Employee shuttle timings, routes, safety and capacity.', responsibleDepartmentId: 'd-log' },
  { id: 'c-it', name: 'IT & Technical Support', description: 'Devices, network, software and system access.', responsibleDepartmentId: 'd-it' },
  { id: 'c-adm', name: 'HR & Administration', description: 'Letters, records, identity cards and policy questions.', responsibleDepartmentId: 'd-hr' },
  { id: 'c-oth', name: 'Other', description: 'Anything that does not fit the categories above.', responsibleDepartmentId: 'd-admin' },
] as const

type SeedPerson = { id: string; fullName: string; code: string; designation: string; departmentId: string; locationId: string; isActive?: boolean }

export const SEED_ADMINS: SeedPerson[] = [
  { id: 'u-adm-1', fullName: 'Meera Nandakumar', code: 'DEMO-1001', designation: 'Grievance Administrator', departmentId: 'd-hr', locationId: 'l-corp' },
  { id: 'u-adm-2', fullName: 'Farhan Qadri', code: 'DEMO-1002', designation: 'Employee Relations Lead', departmentId: 'd-hr', locationId: 'l-corp' },
]

export const SEED_HANDLERS: SeedPerson[] = [
  { id: 'u-hdl-1', fullName: 'Vivek Raghunath', code: 'DEMO-1101', designation: 'Maintenance Supervisor', departmentId: 'd-prod', locationId: 'l-mfg' },
  { id: 'u-hdl-2', fullName: 'Sunita Barua', code: 'DEMO-1102', designation: 'Production Coordinator', departmentId: 'd-prod', locationId: 'l-mfg' },
  { id: 'u-hdl-3', fullName: 'Joseph Kurian', code: 'DEMO-1103', designation: 'Safety Officer', departmentId: 'd-hse', locationId: 'l-mfg' },
  { id: 'u-hdl-4', fullName: 'Lakshmi Tirumala', code: 'DEMO-1104', designation: 'Safety Inspector', departmentId: 'd-hse', locationId: 'l-wh' },
  { id: 'u-hdl-5', fullName: 'Anita Deshmukh', code: 'DEMO-1105', designation: 'HR Business Partner', departmentId: 'd-hr', locationId: 'l-corp' },
  { id: 'u-hdl-6', fullName: 'Imran Sheikh', code: 'DEMO-1106', designation: 'HR Executive', departmentId: 'd-hr', locationId: 'l-mfg' },
  { id: 'u-hdl-7', fullName: 'Ramesh Gollapudi', code: 'DEMO-1107', designation: 'Payroll Specialist', departmentId: 'd-fin', locationId: 'l-corp' },
  { id: 'u-hdl-8', fullName: 'Pooja Salvi', code: 'DEMO-1108', designation: 'Facilities Executive', departmentId: 'd-admin', locationId: 'l-corp' },
  { id: 'u-hdl-9', fullName: 'Naveen Chintala', code: 'DEMO-1109', designation: 'Transport Coordinator', departmentId: 'd-log', locationId: 'l-wh' },
  { id: 'u-hdl-10', fullName: 'Tanya Fernandes', code: 'DEMO-1110', designation: 'IT Support Engineer', departmentId: 'd-it', locationId: 'l-corp' },
  { id: 'u-hdl-11', fullName: 'Harish Bommakanti', code: 'DEMO-1111', designation: 'Calibration Engineer', departmentId: 'd-qc', locationId: 'l-mfg' },
]

export const SEED_EMPLOYEES: SeedPerson[] = [
  { id: 'u-emp-1', fullName: 'Kiran Bhaskar', code: 'DEMO-2001', designation: 'Line Operator', departmentId: 'd-prod', locationId: 'l-mfg' },
  { id: 'u-emp-2', fullName: 'Shalini Mudgal', code: 'DEMO-2002', designation: 'Extrusion Technician', departmentId: 'd-prod', locationId: 'l-mfg' },
  { id: 'u-emp-3', fullName: 'Prakash Yelluri', code: 'DEMO-2003', designation: 'Batching Plant Operator', departmentId: 'd-prod', locationId: 'l-mfg' },
  { id: 'u-emp-4', fullName: 'Rekha Solanki', code: 'DEMO-2004', designation: 'Glazing Line Operator', departmentId: 'd-prod', locationId: 'l-mfg' },
  { id: 'u-emp-5', fullName: 'Danish Ansari', code: 'DEMO-2005', designation: 'Quality Analyst', departmentId: 'd-qc', locationId: 'l-mfg' },
  { id: 'u-emp-6', fullName: 'Vidya Hegde', code: 'DEMO-2006', designation: 'Laboratory Technician', departmentId: 'd-qc', locationId: 'l-mfg' },
  { id: 'u-emp-7', fullName: 'Balaji Manthena', code: 'DEMO-2007', designation: 'Storekeeper', departmentId: 'd-wh', locationId: 'l-wh' },
  { id: 'u-emp-8', fullName: 'Geeta Rawat', code: 'DEMO-2008', designation: 'Inventory Assistant', departmentId: 'd-wh', locationId: 'l-wh' },
  { id: 'u-emp-9', fullName: 'Suresh Pattnaik', code: 'DEMO-2009', designation: 'Forklift Operator', departmentId: 'd-wh', locationId: 'l-wh' },
  { id: 'u-emp-10', fullName: 'Arvind Kolluru', code: 'DEMO-2010', designation: 'Dispatch Executive', departmentId: 'd-log', locationId: 'l-wh' },
  { id: 'u-emp-11', fullName: 'Mallesh Jangam', code: 'DEMO-2011', designation: 'Transit Mixer Driver', departmentId: 'd-log', locationId: 'l-mfg' },
  { id: 'u-emp-12', fullName: 'Nisha Pillai', code: 'DEMO-2012', designation: 'Sales Executive', departmentId: 'd-sales', locationId: 'l-sales' },
  { id: 'u-emp-13', fullName: 'Rohit Bhalerao', code: 'DEMO-2013', designation: 'Area Sales Officer', departmentId: 'd-sales', locationId: 'l-reg' },
  { id: 'u-emp-14', fullName: 'Kavya Srinivas', code: 'DEMO-2014', designation: 'Purchase Executive', departmentId: 'd-proc', locationId: 'l-corp' },
  { id: 'u-emp-15', fullName: 'Omkar Jadhav', code: 'DEMO-2015', designation: 'Accounts Assistant', departmentId: 'd-fin', locationId: 'l-corp' },
  { id: 'u-emp-16', fullName: 'Zoya Merchant', code: 'DEMO-2016', designation: 'Systems Analyst', departmentId: 'd-it', locationId: 'l-corp' },
  { id: 'u-emp-17', fullName: 'Lokesh Vemula', code: 'DEMO-2017', designation: 'Office Assistant', departmentId: 'd-admin', locationId: 'l-corp' },
  { id: 'u-emp-18', fullName: 'Bhavana Teli', code: 'DEMO-2018', designation: 'Safety Assistant', departmentId: 'd-hse', locationId: 'l-mfg' },
  { id: 'u-emp-19', fullName: 'Chandan Mohapatra', code: 'DEMO-2019', designation: 'Recruitment Associate', departmentId: 'd-hr', locationId: 'l-corp' },
  { id: 'u-emp-20', fullName: 'Irfan Lone', code: 'DEMO-2020', designation: 'Machine Operator', departmentId: 'd-prod', locationId: 'l-mfg', isActive: false },
]

export interface Scenario {
  key: string
  /** `{x}` is replaced with one of `variants`. */
  title: string
  description: string
  variants: string[]
  categoryId: (typeof SEED_CATEGORIES)[number]['id']
  /** Departments whose employees plausibly raise it. */
  departments: string[]
  priority: Priority
  confidential?: boolean
  /** Overrides the category's responsible department. */
  handledBy?: string
  attachments?: { name: string; mime: string; kb: number }[]
  progress: string[]
  internal: string
  question: string
  answer: string
  resolution: { summary: string; actionTaken: string }
  escalation?: { authority: string; reason: string; direction: string }
  rejection?: string
}

const ALL = SEED_DEPARTMENTS.map((d) => d.id as string)
const OFFICE = ['d-hr', 'd-sales', 'd-proc', 'd-fin', 'd-it', 'd-admin']
const PLANT = ['d-prod', 'd-qc', 'd-hse']

export const SCENARIOS: Scenario[] = [
  {
    key: 'conveyor', categoryId: 'c-equ', departments: ['d-prod'], priority: 'HIGH',
    title: 'Conveyor on {x} stops without warning', variants: ['glazing line 2', 'pressing line 1', 'sorting line 3'],
    description: 'The conveyor on {x} has stopped three times this week in the middle of a run. We have to clear the belt by hand before restarting it. The stop button works, but the fault light does not come on when this happens.',
    attachments: [{ name: 'conveyor-panel.jpg', mime: 'image/jpeg', kb: 820 }],
    progress: ['Drive motor and belt tension inspected. A loose sensor connection was found near the discharge end.', 'Replacement sensor requested from stores. The line runs with an operator posted at the stop button until it is fitted.'],
    internal: 'Second sensor failure on this line this quarter. Suggest adding it to the monthly checklist.',
    question: 'Does the belt stop at the same point each time, and does it happen on every shift?',
    answer: 'It mostly stops near the discharge end, usually on the second shift after about four hours of running.',
    resolution: { summary: 'The faulty belt sensor was replaced and the conveyor runs normally.', actionTaken: 'Replaced the discharge-end sensor, secured the wiring and ran the line for a full shift without a stop. Added the sensor to the monthly maintenance checklist.' },
    escalation: { authority: 'Department head', reason: 'The replacement drive needs a purchase approval above my limit and the line cannot run safely until then.', direction: 'Purchase approved. Arrange the replacement in the next planned shutdown and keep an operator at the stop button until then.' },
  },
  {
    key: 'extruder-heat', categoryId: 'c-equ', departments: ['d-prod'], priority: 'MEDIUM',
    title: 'Temperature reading on {x} does not match the actual heat', variants: ['uPVC extruder 4', 'uPVC extruder 2', 'the profile cooling bath'],
    description: 'The display on {x} shows a lower temperature than the hand-held meter. The difference is around 12 degrees. We are adjusting by guesswork and several profiles were scrapped yesterday.',
    attachments: [{ name: 'temperature-log.pdf', mime: 'application/pdf', kb: 210 }],
    progress: ['Readings compared against a calibrated meter. The thermocouple is drifting and needs replacement.'],
    internal: 'Check whether the scrapped batch should be recorded against maintenance rather than the operator.',
    question: 'Please share the readings you noted from the hand-held meter and the time you took them.',
    answer: 'At 10:20 the display showed 178 and the meter showed 190. At 14:05 it was 176 against 189.',
    resolution: { summary: 'The thermocouple was replaced and the display now matches the calibrated meter.', actionTaken: 'Fitted a new thermocouple, checked three set points against a calibrated meter and recorded the results in the machine log.' },
  },
  {
    key: 'press-leak', categoryId: 'c-equ', departments: ['d-prod'], priority: 'HIGH',
    title: 'Hydraulic oil leaking from {x}', variants: ['tile press 3', 'tile press 1', 'the aluminium cutting station'],
    description: 'Oil has been dripping from {x} since Monday and collects on the walkway beside it. We put sawdust on it each shift, but the floor is still slippery and the oil level has to be topped up daily.',
    attachments: [{ name: 'press-floor.jpg', mime: 'image/jpeg', kb: 960 }, { name: 'oil-top-up-sheet.pdf', mime: 'application/pdf', kb: 145 }],
    progress: ['Leak traced to a worn seal on the main cylinder. Drip tray placed and the walkway marked off.', 'Seal kit received. Replacement planned for the next shift change.'],
    internal: 'Safety team informed about the walkway. Keep the barrier until the floor is cleaned.',
    question: 'Is the oil coming from the main cylinder or from the pipe joints below it?',
    answer: 'It looks like it comes from the joint just under the main cylinder. The pipes further down are dry.',
    resolution: { summary: 'The worn cylinder seal was replaced and the leak has stopped.', actionTaken: 'Replaced the seal kit, cleaned and degreased the walkway, and monitored the oil level for two days with no loss.' },
    escalation: { authority: 'Department head', reason: 'The seal kit is not in stock and the vendor quotes three weeks. A decision is needed on stopping the press.', direction: 'Stop the press outside peak runs. Procurement has been asked to source the kit locally this week.' },
  },
  {
    key: 'compression-tester', categoryId: 'c-equ', departments: ['d-qc'], priority: 'HIGH', handledBy: 'd-qc',
    title: '{x} gives inconsistent results', variants: ['Cube compression tester', 'Tile flexural strength tester', 'Sieve shaker in the aggregate lab'],
    description: 'Repeat tests on the same batch are giving results that differ by more than 8 percent. The calibration sticker is still valid, but we cannot release material with confidence. Samples are being held.',
    attachments: [{ name: 'repeat-test-results.pdf', mime: 'application/pdf', kb: 330 }],
    progress: ['Reference samples tested. The load cell shows drift at higher loads.', 'External calibration visit requested. Critical samples are being tested on the backup unit.'],
    internal: 'Review material released in the last ten days once the calibration report is in.',
    question: 'Which batch numbers were tested, and how many repeats did you run on each?',
    answer: 'Two batches, five repeats each. The repeat sheet is attached to the grievance.',
    resolution: { summary: 'The equipment was recalibrated and repeat results are within tolerance.', actionTaken: 'Load cell adjusted by the service engineer, verified with reference samples, and a new calibration certificate filed in the laboratory.' },
  },
  {
    key: 'racks', categoryId: 'c-saf', departments: ['d-wh'], priority: 'CRITICAL',
    title: 'Overloaded racks near {x}', variants: ['loading bay 2', 'the finished tile store', 'the uPVC profile bay'],
    description: 'Pallets are stacked above the marked height near {x}. One upright is visibly bent and people walk directly below it to reach the bay. I am worried that a pallet will fall.',
    attachments: [{ name: 'bent-upright.jpg', mime: 'image/jpeg', kb: 1120 }],
    progress: ['Area cordoned off and the top two levels unloaded.', 'Damaged upright tagged. Load limit boards are being replaced on all racks in this row.'],
    internal: 'Ask stores for the last rack inspection record. None is posted at the bay.',
    question: 'Which rack row is it, and is the bent upright on the aisle side or the wall side?',
    answer: 'Row C, the second upright from the entrance, on the aisle side.',
    resolution: { summary: 'The damaged rack was replaced and load limits are now posted.', actionTaken: 'Unloaded and replaced the bent upright, restacked pallets within the marked height, and briefed all three shifts on the limits.' },
    escalation: { authority: 'Safety committee', reason: 'The whole row needs to be taken out of use, which affects dispatch. This needs a decision above the warehouse.', direction: 'Take the row out of use today. Move dispatch stock to the overflow area until the repair is certified.' },
  },
  {
    key: 'ppe', categoryId: 'c-saf', departments: PLANT, priority: 'HIGH',
    title: 'Not enough {x} for the shift', variants: ['dust masks', 'cut-resistant gloves', 'ear protection'],
    description: 'The issue counter has run out of {x} for the second time this month. People are reusing old ones or working without them. New joiners on our shift were told to wait until next week.',
    progress: ['Emergency stock moved from another store and issued to the shift.'],
    internal: 'Reorder level is set too low for the current headcount. Raise with stores.',
    question: 'How many people on your shift are without them today?',
    answer: 'Seven people, including two new joiners.',
    resolution: { summary: 'Stock was issued to everyone on the shift and the reorder level was raised.', actionTaken: 'Issued emergency stock the same day, doubled the reorder level and added a weekly stock check by the safety team.' },
  },
  {
    key: 'guard', categoryId: 'c-saf', departments: ['d-prod', 'd-hse'], priority: 'CRITICAL',
    title: 'Safety guard missing on {x}', variants: ['the aluminium cutting saw', 'the mixer drive shaft', 'the uPVC mitre saw'],
    description: 'The guard on {x} was removed for cleaning last week and has not been put back. The machine is still in use on both shifts. Someone nearly caught a sleeve in it yesterday.',
    attachments: [{ name: 'missing-guard.jpg', mime: 'image/jpeg', kb: 740 }],
    progress: ['Machine locked out until the guard is refitted.'],
    internal: 'Record the near miss separately in the incident register.',
    question: 'Do you know who removed the guard and where it was kept?',
    answer: 'It was removed during the weekly clean. I think it is behind the tool cabinet.',
    resolution: { summary: 'The guard was refitted and the machine released for use after inspection.', actionTaken: 'Locked out the machine, refitted and tested the guard interlock, and briefed the cleaning crew on refitting guards before restart.' },
    escalation: { authority: 'Safety committee', reason: 'The original guard is damaged and running without one is not acceptable. Production wants the machine back today.', direction: 'The machine stays locked out until a certified guard is fitted. Production has been informed.' },
  },
  {
    key: 'chemicals', categoryId: 'c-saf', departments: ['d-wh', 'd-qc'], priority: 'HIGH',
    title: 'Unlabelled chemical containers in {x}', variants: ['the raw material store', 'the test laboratory', 'the additive store'],
    description: 'There are at least six containers in {x} with no labels or with labels that cannot be read. Some are stored next to oxidising material. We do not know how to handle a spill from them.',
    progress: ['Containers moved to a ventilated quarantine area while they are identified.'],
    internal: 'Two containers may be expired sealant. Confirm before disposal.',
    question: 'When did you first notice them, and has anyone handled them since?',
    answer: 'I noticed them on Tuesday during the stock count. Nobody has moved them as far as I know.',
    resolution: { summary: 'All containers were identified, relabelled or sent for disposal.', actionTaken: 'Identified four containers and relabelled them, sent two for authorised disposal, and placed safety data sheets at the store entrance.' },
  },
  {
    key: 'overtime', categoryId: 'c-pay', departments: ['d-prod', 'd-wh', 'd-log', 'd-qc'], priority: 'MEDIUM',
    title: 'Overtime for {x} missing from my payslip', variants: ['the first two weeks', 'the stock-count weekend', 'the holiday shift'],
    description: 'I worked approved overtime during {x}, but it does not appear on this month\'s payslip. My supervisor confirms it was entered. Please check and tell me when it will be paid.',
    attachments: [{ name: 'overtime-approval.pdf', mime: 'application/pdf', kb: 120 }],
    progress: ['Overtime register matched with attendance. The entry was approved after the payroll cut-off.'],
    internal: 'Same cut-off problem as two other cases from this shift.',
    question: 'Please confirm the dates and the number of overtime hours on each date.',
    answer: 'Four hours on Saturday and six hours on Sunday, as shown in the approval sheet.',
    resolution: { summary: 'The missing overtime was approved for payment in the next payroll cycle.', actionTaken: 'Verified the hours against attendance, added an arrears entry for the next cycle and shared the calculation with the employee.' },
    rejection: 'The payslip already includes these overtime hours as an arrears line from the previous month. The calculation has been shared with you.',
  },
  {
    key: 'deduction', categoryId: 'c-pay', departments: ALL, priority: 'MEDIUM',
    title: 'Please explain the {x} on my payslip', variants: ['new deduction', 'change in provident fund amount', 'lower transport allowance'],
    description: 'There is a {x} this month that I do not understand. Nobody informed me about it beforehand. I would like to know what it is for and whether it will continue.',
    progress: ['Payslip components are being compared with last month\'s statement.'],
    internal: 'Payslip descriptions are unclear. Suggest a short note with next month\'s payslips.',
    question: 'Which month does this relate to, and did your salary structure change recently?',
    answer: 'It is on the latest payslip. My structure was revised two months ago.',
    resolution: { summary: 'The change was explained and a written breakdown was shared.', actionTaken: 'Prepared a component-wise comparison of the two payslips and explained the revision to the employee.' },
  },
  {
    key: 'reimbursement', categoryId: 'c-pay', departments: ['d-sales', 'd-proc'], priority: 'LOW',
    title: 'Travel reimbursement pending for {x}', variants: ['customer visits', 'a vendor audit trip', 'the dealer meet'],
    description: 'My travel claim for {x} was submitted with all bills more than five weeks ago. The status still shows as pending, and I have paid for the travel myself.',
    attachments: [{ name: 'travel-bills.pdf', mime: 'application/pdf', kb: 640 }],
    progress: ['Claim located. One hotel bill needs a tax number before it can be passed.'],
    internal: 'Claim was waiting in an approver queue for a manager on leave.',
    question: 'Can you share the hotel bill with the tax number visible?',
    answer: 'The hotel has sent a corrected bill. I have added it here.',
    resolution: { summary: 'The claim was approved and scheduled for payment.', actionTaken: 'Obtained the corrected bill, routed the claim to an alternate approver and scheduled the payment.' },
    rejection: 'The claim was submitted after the 60-day limit without prior approval, so it cannot be processed under the travel policy.',
  },
  {
    key: 'biometric', categoryId: 'c-att', departments: ALL, priority: 'MEDIUM',
    title: 'Attendance shows absent for {x} although I worked', variants: ['two days', 'Monday', 'the night shift'],
    description: 'My attendance record shows absent for {x}, but I was on duty for the full shift. The fingerprint reader at the gate was not responding, and the guard noted my name in the manual register.',
    progress: ['Manual gate register requested to confirm the entry.'],
    internal: 'Reader at gate 2 failed for about three hours. Others may be affected.',
    question: 'Which gate did you use, and at what time did you enter?',
    answer: 'I used the main gate at about 5:50 in the morning. The guard wrote it in the register.',
    resolution: { summary: 'The attendance record was corrected.', actionTaken: 'Matched the manual register with the shift roster, corrected the record and informed payroll before the cut-off.' },
    rejection: 'The gate register and the shift roster do not show an entry for the dates mentioned. You can raise a new grievance if you have other proof.',
  },
  {
    key: 'leave-balance', categoryId: 'c-att', departments: ALL, priority: 'LOW',
    title: 'Leave balance is wrong after {x}', variants: ['the year-end update', 'my sick leave', 'a cancelled leave'],
    description: 'My leave balance dropped by four days after {x}. I have checked my approved leave and the numbers do not match. Please correct it before I apply for planned leave next month.',
    progress: ['Leave history exported and compared with approvals.'],
    internal: 'Cancelled leave is not being credited back automatically.',
    question: 'Can you list the leave dates you believe were counted incorrectly?',
    answer: 'The two days in the second week and the two that I cancelled at the end of the month.',
    resolution: { summary: 'Four days were credited back to the leave balance.', actionTaken: 'Reversed the cancelled leave entries, confirmed the new balance and reported the system issue to IT.' },
  },
  {
    key: 'double-shift', categoryId: 'c-shf', departments: ['d-prod', 'd-qc', 'd-wh'], priority: 'HIGH',
    title: 'Back-to-back shifts without {x}', variants: ['a rest day', 'enough rest hours', 'prior notice'],
    description: 'I have been rostered for consecutive shifts without {x} for the third week. I raised it with the shift in-charge, but the roster did not change. It is becoming difficult to work safely.',
    attachments: [{ name: 'shift-roster.pdf', mime: 'application/pdf', kb: 180 }],
    progress: ['Rosters for the last four weeks requested from the shift in-charge.', 'Two open positions on this shift confirmed. A temporary cover plan is being prepared.'],
    internal: 'Pattern affects at least five people on the same shift.',
    question: 'Please share the dates of the consecutive shifts from the last three weeks.',
    answer: 'The roster is attached. The affected dates are marked on it.',
    resolution: { summary: 'The roster was revised and rest days are now protected.', actionTaken: 'Rebalanced the shift roster, arranged cover from the general shift and asked the shift in-charge to get approval for any future double shift.' },
    escalation: { authority: 'HR grievance committee', reason: 'The production schedule leaves no cover for rest days. This needs agreement between HR and the plant.', direction: 'Rest days take precedence. The plant will bring in temporary cover from next week.' },
  },
  {
    key: 'shift-change', categoryId: 'c-shf', departments: ['d-prod', 'd-log', 'd-wh'], priority: 'LOW',
    title: 'Request for a fixed shift because of {x}', variants: ['a medical condition', 'evening classes', 'family care'],
    description: 'I would like to move to a fixed morning shift because of {x}. The rotating roster makes this very hard. I am willing to swap with a colleague who prefers evenings.',
    progress: ['Discussed with the shift in-charge. A possible swap has been identified.'],
    internal: 'Medical document seen by HR only. Do not attach it here.',
    question: 'From which date do you need the change, and is it temporary or permanent?',
    answer: 'From the start of next month, for about six months.',
    resolution: { summary: 'A six-month fixed morning shift was agreed.', actionTaken: 'Confirmed the swap with both employees and updated the roster from the first of the month.' },
    rejection: 'The team has the minimum number of people needed on the evening shift, so a fixed morning shift is not possible this quarter. You can apply again after the next roster review.',
  },
  {
    key: 'supervisor', categoryId: 'c-con', departments: ALL, priority: 'HIGH', confidential: true,
    title: 'Disrespectful language from {x}', variants: ['a supervisor', 'a senior colleague', 'a contractor lead'],
    description: 'I am repeatedly spoken to in a disrespectful way by {x} in front of the team. It has happened several times this month. I would like it to stop and I do not want my name shared with the person.',
    progress: ['An initial conversation with the employee has been completed. Statements will be taken separately.'],
    internal: 'Keep all notes in this record. Do not discuss it with the line manager.',
    question: 'Were there witnesses on any of these occasions? You do not have to name them here.',
    answer: 'Yes, two people were present on both occasions. I can share names in person.',
    resolution: { summary: 'The matter was addressed with the person concerned and follow-up is in place.', actionTaken: 'Held separate meetings, issued a formal reminder on workplace conduct and scheduled a check-in with the employee after 30 days.' },
    escalation: { authority: 'HR grievance committee', reason: 'The accounts differ and the matter needs a formal hearing by the committee.', direction: 'The committee has heard both sides. Proceed with the formal reminder and a 30-day follow-up.' },
  },
  {
    key: 'favouritism', categoryId: 'c-con', departments: ['d-prod', 'd-sales', 'd-wh'], priority: 'MEDIUM', confidential: true,
    title: 'Unfair treatment in {x}', variants: ['overtime allocation', 'work assignments', 'training nominations'],
    description: 'The same few people are always chosen when it comes to {x}. Others who asked in advance are not considered and no reason is given. I would like the process to be fair and visible.',
    progress: ['Allocation records for the last two months are being reviewed.'],
    internal: 'Records suggest there is no written rotation at all.',
    question: 'Can you give one or two examples with approximate dates?',
    answer: 'In the last two weekends the same three people were selected, although four others had asked.',
    resolution: { summary: 'A written rotation list was introduced.', actionTaken: 'Reviewed two months of records, agreed a rotation with the team lead and asked for the list to be displayed on the notice board.' },
    rejection: 'The allocation records for the period show an even rotation across the team. The summary has been shared with you. You can raise a new grievance if the pattern changes.',
  },
  {
    key: 'shuttle', categoryId: 'c-trn', departments: ['d-prod', 'd-qc', 'd-wh', 'd-hse'], priority: 'MEDIUM',
    title: 'Employee shuttle for {x} runs late', variants: ['the first shift', 'the second shift', 'the general shift'],
    description: 'The shuttle for {x} has arrived 25 to 40 minutes late on most days this month. We are marked late although we are at the pick-up point on time.',
    progress: ['Trip logs requested from the transport vendor.', 'A revised pick-up order is being tried this week.'],
    internal: 'The vendor changed drivers without informing us.',
    question: 'Which pick-up point do you use, and on which days was the shuttle late?',
    answer: 'The second stop on the route. It was late on Monday, Tuesday and Thursday.',
    resolution: { summary: 'The route was revised and the shuttle now arrives before the shift starts.', actionTaken: 'Reordered the stops, moved departure 15 minutes earlier and corrected the late marks caused by the delay.' },
  },
  {
    key: 'shuttle-safety', categoryId: 'c-trn', departments: ['d-prod', 'd-wh', 'd-qc'], priority: 'HIGH',
    title: 'Employee shuttle is {x}', variants: ['overcrowded on the evening trip', 'missing working seat belts', 'driven too fast on the return trip'],
    description: 'The shuttle is {x}. Several of us have complained to the driver, but nothing has changed. It feels unsafe, especially after dark.',
    progress: ['Vehicle inspection carried out with the vendor.'],
    internal: 'Check the vendor contract for vehicle condition clauses.',
    question: 'What is the vehicle number and the usual trip time?',
    answer: 'It is the evening trip that leaves at 6:15. I will note the vehicle number today.',
    resolution: { summary: 'The vehicle was replaced and capacity limits are being enforced.', actionTaken: 'The vendor provided a replacement vehicle and driver. A headcount is now taken at the boarding point.' },
  },
  {
    key: 'canteen', categoryId: 'c-fac', departments: ALL, priority: 'MEDIUM',
    title: 'Poor food quality at the canteen during {x}', variants: ['the night shift', 'lunch', 'weekend shifts'],
    description: 'The food served during {x} is often cold and sometimes stale. Several people have stopped eating there. The menu is also not displayed.',
    progress: ['Surprise check carried out. Holding temperatures were below the required level.'],
    internal: 'Contract renewal is due in two months. Record this for the review.',
    question: 'On which days was the food stale, and what was served?',
    answer: 'On Wednesday and Friday. It was mostly the rice and the curry.',
    resolution: { summary: 'The caterer has corrected the storage problem and the menu is displayed.', actionTaken: 'Issued a notice to the caterer, replaced the food warmers and started a weekly quality check with employee representatives.' },
  },
  {
    key: 'water', categoryId: 'c-fac', departments: ['d-prod', 'd-qc', 'd-wh', 'd-hse', 'd-log'], priority: 'HIGH',
    title: 'Drinking water unit not working near {x}', variants: ['the kiln area', 'loading bay 1', 'the batching plant'],
    description: 'The drinking water unit near {x} has not worked for four days. The next one is a ten-minute walk away and it is very hot in this area during the afternoon.',
    progress: ['Temporary water cans placed. A technician has been called.'],
    internal: 'Unit is out of warranty. Compare repair and replacement cost.',
    question: 'Is there no water at all, or is it only the cooling that has failed?',
    answer: 'There is no water at all from either tap.',
    resolution: { summary: 'The water unit was repaired and tested.', actionTaken: 'Replaced the pump, cleaned the tank, tested the water and added the unit to the monthly service list.' },
  },
  {
    key: 'washroom', categoryId: 'c-fac', departments: ALL, priority: 'MEDIUM',
    title: 'Washrooms near {x} are not maintained', variants: ['the packing area', 'the second floor', 'the dispatch gate'],
    description: 'The washrooms near {x} are not cleaned regularly and two taps are broken. There is often no soap. It has been like this for more than two weeks.',
    progress: ['Plumber assigned for the taps. The cleaning schedule is being reviewed.'],
    internal: 'Housekeeping is short by two people on the evening shift.',
    question: 'Is it worse on a particular shift?',
    answer: 'Yes, it is mostly the evening and night shifts.',
    resolution: { summary: 'Taps were repaired and a cleaning schedule is displayed.', actionTaken: 'Replaced both taps, added an evening cleaning round and placed a signed checklist at the entrance.' },
  },
  {
    key: 'lighting', categoryId: 'c-fac', departments: ['d-wh', 'd-log', 'd-prod'], priority: 'HIGH',
    title: 'Poor lighting in {x}', variants: ['the outdoor yard', 'the vehicle loading area', 'the stairwell to the control room'],
    description: 'Several lights in {x} have failed. It is hard to see obstacles after sunset and people have tripped twice this week.',
    attachments: [{ name: 'yard-at-night.jpg', mime: 'image/jpeg', kb: 510 }],
    progress: ['Electrician has inspected the circuit. Four fixtures need replacement.'],
    internal: 'Portable lights issued from maintenance until the fixtures arrive.',
    question: 'How many lights are out, and where exactly are they?',
    answer: 'Four lights, all on the side closest to the gate.',
    resolution: { summary: 'All failed lights were replaced.', actionTaken: 'Replaced four fixtures and the photocell, and checked light levels after dark.' },
  },
  {
    key: 'vpn', categoryId: 'c-it', departments: OFFICE, priority: 'MEDIUM',
    title: 'Cannot connect to {x}', variants: ['the VPN from the field', 'the inventory system', 'the shared drive'],
    description: 'I have not been able to connect to {x} since the last update. It shows a time-out error after about a minute. I have restarted the laptop twice. Customer work is getting delayed.',
    attachments: [{ name: 'timeout-error.png', mime: 'image/png', kb: 230 }],
    progress: ['Access logs checked. The account policy did not refresh after the update.'],
    internal: 'Three similar tickets since the update. Consider pushing the policy to everyone.',
    question: 'Are you on office Wi-Fi or a mobile hotspot when it fails?',
    answer: 'It fails on both. It worked normally until last Thursday.',
    resolution: { summary: 'Access has been restored.', actionTaken: 'Reset the account policy, updated the client and confirmed the connection with the employee over a call.' },
  },
  {
    key: 'laptop', categoryId: 'c-it', departments: [...OFFICE, 'd-qc'], priority: 'LOW',
    title: 'Replacement needed for {x}', variants: ['a very slow laptop', 'a faulty barcode scanner', 'a damaged office printer'],
    description: 'I need a replacement for {x}. It takes a long time to start and often stops working in the middle of a task. Support has repaired it twice already.',
    progress: ['Diagnostics completed. The device is out of warranty.'],
    internal: 'One spare unit is available in the store.',
    question: 'What is the asset tag number on the device?',
    answer: 'The tag is worn out, but the last four digits are 4417.',
    resolution: { summary: 'A replacement device was issued.', actionTaken: 'Issued a unit from spare stock, moved the data and returned the old device for disposal.' },
    rejection: 'The device passed all diagnostics after the last repair and is not yet due for replacement. Support will review it again if the problem returns.',
  },
  {
    key: 'letter', categoryId: 'c-adm', departments: ALL, priority: 'LOW',
    title: '{x} not issued yet', variants: ['Employment certificate', 'Replacement identity card', 'Increment letter'],
    description: 'I requested this document three weeks ago and have reminded the office twice. I need it for a bank application with a deadline at the end of this month.',
    progress: ['Request found. The letter is waiting for a signature.'],
    internal: 'The signatory was on leave. An alternate signatory is approved.',
    question: 'Does the bank need a printed copy or is a signed PDF enough?',
    answer: 'A signed PDF is enough.',
    resolution: { summary: 'The document was issued.', actionTaken: 'Prepared the document, obtained the signature from the alternate signatory and handed it to the employee.' },
  },
  {
    key: 'parking', categoryId: 'c-oth', departments: ALL, priority: 'LOW',
    title: 'Two-wheeler parking is {x}', variants: ['not covered', 'full before the second shift', 'used by outside vehicles'],
    description: 'The two-wheeler parking area is {x}. Many employees have to leave their vehicles outside the gate, where there is no security.',
    progress: ['Parking area measured. Space for about 30 more vehicles is possible.'],
    internal: 'Check with security before the layout is changed.',
    question: 'At what time do you usually arrive?',
    answer: 'About ten minutes before the shift starts.',
    resolution: { summary: 'The parking area was extended.', actionTaken: 'Marked extra bays, asked security to restrict the area to employees and issued parking stickers.' },
    rejection: 'A covered parking structure needs a separate capital approval and cannot be handled as a grievance. The suggestion has been passed to Administration.',
  },
]
