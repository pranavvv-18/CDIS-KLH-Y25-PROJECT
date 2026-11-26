# Cloud-Based Complaint and Grievance Management System

> A centralized cloud-based platform for efficient complaint management, built with React and FastAPI and deployed on AWS.

![Status](https://img.shields.io/badge/status-proposed%20%C2%B7%20first%20review-orange)
![Course](https://img.shields.io/badge/course-25CS2206E-blue)
![Cloud](https://img.shields.io/badge/cloud-AWS-FF9900)
![Frontend](https://img.shields.io/badge/frontend-React-61DAFB)
![Backend](https://img.shields.io/badge/backend-FastAPI-009688)
![Database](https://img.shields.io/badge/database-PostgreSQL-336791)

Course project for **Cloud Infrastructure and Services (25CS2206E)**, A.Y. 2026–2027, at **KLH Bachupally Campus, KL University**.

> **Project status:** This project is at the **first project review** stage. Everything below describes the **proposed** design. Implementation has not started yet.

---

## Table of contents

- [Overview](#overview)
- [Problem statement](#problem-statement)
- [Objectives](#objectives)
- [Key features](#key-features)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [System workflow](#system-workflow)
- [Functional modules](#functional-modules)
- [Expected outcomes](#expected-outcomes)
- [Future scope](#future-scope)
- [Repository contents](#repository-contents)
- [Team](#team)

---

## Overview

In many institutions, complaints are still handled through physical registers, emails and spreadsheets. As a result, records end up scattered, follow-ups are slow, and complainants can't see what is happening with their complaint.

This project proposes a web platform where students and other users can:

- register complaints,
- upload supporting documents or images, and
- track each complaint until it is resolved.

Administrators can review complaints, assign them for resolution, update their status and generate reports on complaint statistics.

The application will run on AWS:

| AWS service | What it does in this project |
|---|---|
| Amazon EC2 | Hosts the application |
| Amazon S3 | Stores uploaded attachments |
| Amazon RDS for PostgreSQL | Stores structured complaint records |
| Amazon CloudWatch | Monitors performance and availability |
| AWS IAM | Controls the application's access to AWS resources |

## Problem statement

> Traditional complaint handling approaches often lack centralized tracking, systematic assignment and efficient reporting, resulting in delays and limited visibility into complaint resolution.

The specific problems this project addresses:

1. Complaints are registered and records are maintained manually.
2. Complaint information is not kept in one central place.
3. It is hard to track how a complaint is progressing.
4. Assigning complaints to the responsible personnel takes time.
5. Complainants get little transparency.
6. Complaint statistics are difficult to analyze.

### Existing system vs proposed system

| Existing system | Proposed system |
|---|---|
| Physical registers | Online complaint registration |
| Email-based submissions | Centralized complaint database |
| Spreadsheet-based tracking | Supporting file uploads |
| Manual follow-ups | Unique complaint tracking |
| Fragmented complaint records | Administrator-based assignment |
| Time-consuming reporting | Status updates and centralized reporting |

## Objectives

- Develop an accessible complaint registration platform.
- Enable uploads of supporting documents and images.
- Provide complaint status tracking.
- Enable administrators to assign and manage complaints.
- Maintain centralized complaint records.
- Generate complaint statistics and reports.
- Deploy the platform on AWS.

## Key features

- User registration and login
- Complaint submission and categorization
- Attachment uploads
- Complaint tracking
- Administrator dashboard
- Status management
- Reporting and analytics

## Technology stack

| Layer | Technology | Role |
|---|---|---|
| Frontend | **React** | User interface, dashboards and the complaint tracking experience |
| Backend | **Python FastAPI** | REST API, authentication, complaint processing, business logic and calls to AWS services |
| Database | **PostgreSQL** | Users, complaints, categories, assignments and status history |
| Application hosting | **Amazon EC2** | Hosts the React build and the FastAPI backend |
| File storage | **Amazon S3** | Stores uploaded images and supporting documents |
| Managed database | **Amazon RDS for PostgreSQL** | Managed relational database hosting |
| Monitoring | **Amazon CloudWatch** | Application and infrastructure metrics, logs and alarms |
| Access management | **AWS IAM** | Controls the application's access to AWS resources |

## System architecture

```mermaid
flowchart LR
    subgraph L1["Layer 1 · Users"]
        U["Students / General Users"]
        A["Administrators"]
    end

    subgraph L2["Layer 2 · Application interface"]
        R["React frontend<br/>User dashboard · Admin dashboard<br/>Complaint submission and tracking"]
    end

    subgraph AWS["AWS Cloud"]
        subgraph L3["Layer 3 · Application hosting"]
            E["Amazon EC2<br/>Python FastAPI backend<br/>REST API · Authentication · Complaint processing"]
        end
        subgraph L4["Layer 4 · Cloud services"]
            RDS[("Amazon RDS for PostgreSQL<br/>Users · Complaints · Categories<br/>Assignments · Status history · Timestamps")]
            S3[["Amazon S3<br/>Images · Documents · Attachments"]]
            CW["Amazon CloudWatch<br/>Logs · Metrics · Alarms"]
            IAM["AWS IAM<br/>Access permissions"]
        end
    end

    U --> R
    A --> R
    R <-->|HTTPS REST| E
    E <-->|SQL| RDS
    E <-->|Upload / retrieve files| S3
    E -.->|Logs and metrics| CW
    IAM -.->|IAM role permissions| E
```

How the parts connect:

- Users and administrators reach the system only through the **React** interface.
- React talks to the **FastAPI** backend over **HTTPS REST APIs**.
- FastAPI runs on **Amazon EC2**. It is the only component that touches data:
  - It reads and writes structured records in **Amazon RDS for PostgreSQL**.
  - It stores and retrieves attachments in **Amazon S3**.
- **Amazon CloudWatch** receives application logs and monitoring metrics. It is a monitoring service, not a data store.
- **AWS IAM** controls which AWS resources the application is allowed to access.
- Users never connect directly to the database or to storage.

**Why S3 and RDS serve different purposes:** RDS holds structured, relational records that the application queries, such as users, complaints, assignments and status history. S3 holds files, such as photos and PDFs, which don't belong in a relational database.

## System workflow

```mermaid
flowchart TD
    subgraph P1["User · Submit"]
        S1["1. Opens the application"] --> S2["2. Registers or logs in"]
        S2 --> S3["3. Submits a complaint"]
        S3 --> S4["4. Selects the complaint category"]
        S4 --> S5["5. Uploads supporting attachments"]
    end

    subgraph P2["FastAPI on EC2 · Process and store"]
        S6["6. FastAPI validates and processes the request"]
        S6 --> S7["7. Complaint information stored in Amazon RDS"]
        S6 --> S8["8. Attachments stored in Amazon S3"]
    end

    subgraph P3["Administrator · Review and resolve"]
        S9["9. Reviews submitted complaints"] --> S10["10. Assigns to the responsible department or person"]
        S10 --> S11["11. Updates status as the issue progresses"]
    end

    subgraph P4["Track and report"]
        S12["12. User tracks complaint progress"]
        S13["13. Administrator generates reports"]
    end

    S5 --> S6
    S7 --> S9
    S8 --> S9
    S11 --> S12
    S11 --> S13
```

## Functional modules

| User module | Administrator module | Reporting module |
|---|---|---|
| Registration and authentication | Complaint dashboard | Total complaints |
| Complaint submission | Viewing and filtering complaints | Pending complaints |
| Attachment uploads | Complaint assignment | Resolved complaints |
| Complaint tracking | Status management | Category-wise complaint statistics |
| Viewing status updates | Category management | Complaint resolution trends |

## Expected outcomes

These are goals for the implementation phase. They have not been measured yet.

- Centralized complaint management
- Improved tracking transparency
- Better administrative organization
- Easier record maintenance
- Simplified reporting

## Future scope

These items are **not** part of the current proposal:

- Automated email and SMS notifications
- AI-assisted complaint categorization
- Priority-based complaint assignment
- Advanced analytics dashboards
- Mobile application integration

## Repository contents

| File | Description |
|---|---|
| `CDIS_Project_Abstract_Grievance_Management_System.docx` | Project abstract submitted for the course |
| `Cloud-Based Complaint and Grievance Management System — First Project Review.pptx` | Slides for the first project review |
| `README.md` | This document |

Source code will be added to this repository as implementation begins.

## Team

| Name | Roll number |
|---|---|
| Samrat Reddy | 2520030131 |
| Vaka Pranav | 2520030207 |
| S. Ashwanth Reddy | 2520030081 |

**Faculty guide:** Dr. S. Vinay Kumar

**Institution:** KLH Bachupally Campus, KL University, Bowrampet, Hyderabad, Telangana, India

---

<sub>Academic project for Cloud Infrastructure and Services (25CS2206E), A.Y. 2026–2027.</sub>
