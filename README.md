# End-to-End CI/CD Pipeline for a Microservices E-Commerce Application

An industry-style DevOps capstone project implementing a fully automated, 8-stage CI/CD delivery pipeline with **3 quality gates** for a containerized microservices application (**Frontend, Product Service, Cart Service, and Redis Database**).

---

## 1. Architecture & Pipeline Workflow

```text
[Developer] ──(Git Push)──> [GitHub Repo] ──(Trigger)──> [Jenkins CI Server]
                                                                │
        ┌───────────────────────────────────────────────────────┘
        ▼
[1. Checkout Code] ──> [2. Pytest Unit Tests] ──> [3. SonarQube Gate (Gate 1)]
                                                                │
        ┌───────────────────────────────────────────────────────┘
        ▼
[4. Docker Build] ──> [5. Trivy Vuln Scan (Gate 2)] ──> [6. Push to AWS ECR]
                                                                │
        ┌───────────────────────────────────────────────────────┘
        ▼
[7. Ansible Deploy: Dev & Staging] ──> [8. Manual Approval (Gate 3)] ──> [Prod Live]
```

### Pipeline Stages & Quality Gates
1. **Checkout Code:** Clones the repository from GitHub (`main` branch).
2. **Unit Tests:** Runs automated `pytest` suites independently across `product-service` and `cart-service`.
3. **Static Code Analysis (Quality Gate 1):** Runs `sonar-scanner-cli` via Docker against SonarQube Server and halts the pipeline if the Quality Gate fails.
4. **Build Docker Images:** Packages `frontend` (Nginx), `product-service` (Python/Flask), and `cart-service` (Python/Flask) into versioned Docker images tagged with the Jenkins `BUILD_NUMBER`.
5. **Container Vulnerability Scan (Quality Gate 2):** Scans all 3 Docker images using **Trivy** and blocks the pipeline if any fixable `CRITICAL` vulnerabilities are detected.
6. **Artifact Registry Push:** Authenticates via AWS IAM Role and pushes verified images to private **AWS ECR** repositories.
7. **Multi-Environment Deployment (Dev & Staging):** Uses **Ansible** roles and Jinja2 templates to configure Docker and deploy containers via Docker Compose on Dev and Staging EC2 instances.
8. **Production Release Gate (Quality Gate 3):** Pauses for manual human sign-off before Ansible promotes the verified build to Production.

---

## 2. Tech Stack & Tools

| Category | Tools Used |
| :--- | :--- |
| **Cloud & IAM** | AWS EC2 (Ubuntu), AWS ECR, AWS IAM Roles |
| **Source Control** | Git, GitHub |
| **CI/CD Orchestration** | Jenkins (Declarative Pipeline) |
| **Code Quality & Security** | SonarQube (`9.9 LTS`), Trivy |
| **Containerization** | Docker, Docker Compose |
| **Configuration Management** | Ansible (Roles, Inventories, Jinja2 Templates) |
| **Application Stack** | Nginx (Frontend), Python Flask (Microservices), Redis (Database), Pytest |

---

## 3. Infrastructure & Server Topology (`us-east-1`)

| Server Role | Instance Type | Ports Opened | Installed Stack |
| :--- | :--- | :--- | :--- |
| **CI / Quality Server** | `t3.medium` | `22`, `8080`, `9000` | Jenkins, SonarQube (Docker), Trivy, Ansible, Docker, AWS CLI |
| **Dev Environment** | `t2.micro` | `22`, `80`, `5001-5002` | Docker, Docker Compose, AWS CLI (managed via Ansible) |
| **Staging Environment** | `t2.micro` | `22`, `80`, `5001-5002` | Docker, Docker Compose, AWS CLI (managed via Ansible) |
| **Production Environment** | `t2.micro` | `22`, `80`, `5001-5002` | Docker, Docker Compose, AWS CLI (managed via Ansible) |

*All 4 EC2 instances are attached to an IAM Role with `AmazonEC2ContainerRegistryPowerUser` permissions to securely pull/push images without hardcoding AWS access keys.*

---

## 4. Repository Structure

```text
ecommerce-capstone/
├── frontend/
│   ├── index.html                   # Web UI calling backend microservices
│   └── Dockerfile                   # Nginx container image
|   └── app.js
|
├── product-service/
│   ├── app.py                       # Flask REST API (Port 5001)
│   ├── test_app.py                  # Pytest unit test
│   ├── requirements.txt             # Python dependencies
│   └── Dockerfile                   # Python 3.11 slim image
├── cart-service/
│   ├── app.py                       # Flask REST API (Port 5002)
│   ├── test_app.py                  # Pytest unit test
│   ├── requirements.txt             # Python dependencies
│   └── Dockerfile                   # Python 3.11 slim image
├── ansible/
│   ├── ansible.cfg                  # Disables interactive SSH host key prompts
│   ├── deploy.yml                   # Master deployment playbook
│   ├── inventories/
│   │   ├── dev.ini                  # Dev EC2 host configuration
│   │   ├── staging.ini              # Staging EC2 host configuration
│   │   └── prod.ini                 # Production EC2 host configuration
│   └── roles/
│       └── deploy-app/
│           ├── tasks/main.yml       # Installs Docker, logs into ECR, runs Compose
│           └── templates/
│               └── docker-compose.yml.j2  # Dynamic image tag injection
└── jenkinsfile                      # 8-stage declarative CI/CD pipeline
```

---

## 5. Setup & Execution Guide

1. **Provision AWS Infrastructure:**
   * Create 3 ECR repositories (`ecommerce-frontend`, `ecommerce-product`, `ecommerce-cart`) in `us-east-1`.
   * Create an EC2 IAM Role with `AmazonEC2ContainerRegistryPowerUser` and attach it to all 4 EC2 instances.
2. **Configure CI Server:**
   * Install Java 17, Jenkins, Docker, Trivy, Ansible, AWS CLI, and Pytest.
   * Run SonarQube container on port `9000` and configure a Webhook pointing to `http://<CI-SERVER-IP>:8080/sonarqube-webhook/`.
   * Add `jenkins` user to the `docker` group and store the EC2 `.pem` key in `/var/lib/jenkins/.ssh/`.
3. **Run Pipeline:**
   * Configure a Jenkins Pipeline job pointing to `https://github.com` (`*/main`, script path `jenkinsfile`).
   * Trigger **Build Now**, verify Staging at `http://<STAGING-IP>`, and approve Stage 8 to deploy Production at `http://<PROD-IP>`.

---

## 6. Challenges Faced & Troubleshooting Log ("What Broke & How We Fixed It")

1. **Pytest Import File Mismatch Across Microservices**
   * *Issue:* Running `pytest product-service/ cart-service/` in a single command failed with `import file mismatch` because both services had identically named `test_app.py` files.
   * *Resolution:* Separated test execution into sequential commands (`pytest product-service/` followed by `pytest cart-service/`).
2. **Docker Socket Permission Denied in Jenkins**
   * *Issue:* Jenkins pipeline builds failed on `docker run` with `permission denied while trying to connect to the docker API`.
   * *Resolution:* Added the `jenkins` user to the `docker` group (`usermod -aG docker jenkins`) and restarted the Jenkins daemon.
3. **SonarQube Docker Scanner Permissions & Report Path**
   * *Issue:* Running `sonarsource/sonar-scanner-cli` in Docker caused `AccessDeniedException` on `/opt/sonar-scanner/.sonar/cache` and prevented Jenkins from locating `report-task.txt` for `waitForQualityGate`.
   * *Resolution:* Mounted the workspace with matching UID/GID (`--user "$(id -u):$(id -g)"`), redirected cache via `-e SONAR_USER_HOME=/usr/src/.sonar`, and set `-Dsonar.working.directory=/usr/src/.scannerwork`.
4. **Target EC2 ECR Authentication Failure During Ansible Deployment**
   * *Issue:* Ansible failed on Dev/Staging hosts with `Unable to locate credentials` during `aws ecr get-login-password`.
   * *Resolution:* Attached the `Jenkins-ECR-Role` IAM role not only to the CI server, but also to the Dev, Staging, and Production EC2 instances.
