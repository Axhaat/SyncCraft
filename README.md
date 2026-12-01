# SyncCraft: Real-Time Collaborative Tool (Code Editor & Whiteboard)

[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3-brightgreen.svg)](https://spring.io/projects/spring-boot)
[![Java 21](https://img.shields.io/badge/Java-21-orange.svg)](https://www.oracle.com/java/)
[![Redis](https://img.shields.io/badge/Redis-7.0-red.svg)](https://redis.io/)
[![Angular](https://img.shields.io/badge/Angular-20-dd0031.svg)](https://angular.dev/)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-Production-326ce5.svg)](https://kubernetes.io/)

**SyncCraft** is a distributed, high-performance real-time collaborative workspace supporting live code editing and an interactive whiteboard canvas. Built to solve classic distributed systems challenges — real-time state synchronization, conflict resolution via Operational Transformation (OT), scalable multi-node pub-sub broadcasting, and low-latency cursor presences.

---

## 🏗️ Architecture & System Topology

```
                         [ Browser Client 1 ]       [ Browser Client 2 ]
                                  \                         /
                           WebSocket (STOMP)       WebSocket (STOMP)
                                    \                     /
                             +-------------------------------+
                             |    Nginx Load Balancer /      |
                             |    Kubernetes Ingress         |
                             +---------------+---------------+
                                             |
                      +----------------------+----------------------+
                      |                      |                      |
             +--------v--------+    +--------v--------+    +--------v--------+
             | Spring Boot Pod |    | Spring Boot Pod |    | Spring Boot Pod |
             |     Node 1      |    |     Node 2      |    |     Node 3      |
             +--------+--------+    +--------+--------+    +--------+--------+
                      |                      |                      |
                      +----------------------+----------------------+
                                             |
                                  +----------v----------+
                                  |   Redis Pub/Sub &   |
                                  |     State Store     |
                                  +---------------------+
```

### Key Architectural Pillars

1. **Distributed Multi-Pod Scaling (Redis Pub/Sub)**:
   - Backend nodes do not keep isolated in-memory state.
   - When User A connected to **Pod 1** types code, Pod 1 transforms the operation and publishes a `SyncEvent` to Redis topic `synccraft-events`.
   - Redis broadcasts the message to **Pod 2** and **Pod 3**, which immediately route the edit to User B and User C via their open WebSocket connections.

2. **Operational Transformation (OT) Engine**:
   - Manages text operations: `TextOperation(opType, position, text, clientVersion, serverVersion)`.
   - Resolves concurrent edits out-of-order without locking.
   - Performs positional shifts when prior ops insert or delete characters before or within an incoming operation's index range.

3. **Presence & Multi-Cursor Engine**:
   - Streams live cursor position (`cursorLine`, `cursorColumn`, `selectionRange`, `canvasX`, `canvasY`) with color-coded avatar tags.
   - Heartbeat & disconnect cleanup ensures ghost cursors vanish cleanly.

4. **Dual Collaborative Modes**:
   - **Code Editor**: Live syntax highlighting (Java, TypeScript, Python, HTML, C++) with remote user cursor flags and sandbox execution runner simulation.
   - **Interactive Whiteboard**: Vector drawing tool (Freehand Pen, Rectangles, Circles, Lines, Sticky Notes) with object state sync.

---

## 📁 Repository Structure

```
amazing-bardeen/
├── backend/                  # Spring Boot 3.3 Java 21 Backend
│   ├── src/main/java/
│   │   └── com/synccraft/
│   │       ├── config/       # STOMP WebSocket & Redis configuration
│   │       ├── controller/   # WebSocket @MessageMapping & REST endpoints
│   │       ├── model/        # TextOperation, CanvasElement, UserPresence, SyncEvent
│   │       ├── service/      # OT Algorithm, Redis Publisher/Subscriber, RoomManager
│   │       └── util/         # NodeIdentifier for pod origin tracking
│   ├── src/test/java/        # JUnit 5 unit tests for OT algorithm
│   ├── Dockerfile
│   └── pom.xml
├── frontend/                 # Angular 20 Frontend Application
│   ├── src/app/
│   │   ├── components/       # Navbar, PresenceBar, CodeEditor, Whiteboard, RoomJoin
│   │   ├── models/           # TypeScript state interfaces
│   │   └── services/         # WebSocketService, OtService, RoomService
│   └── Dockerfile
├── k8s/                      # Production Kubernetes Manifests
│   ├── backend-deployment.yaml
│   ├── frontend-deployment.yaml
│   ├── redis-deployment.yaml
│   ├── ingress.yaml
│   └── hpa.yaml
├── docker-compose.yml        # Local multi-node cluster demo
├── nginx.conf                # Load balancer config for WebSockets
└── README.md
```

---

## ⚡ Quickstart Guide

### Option A: Run Local Multi-Node Cluster with Docker Compose

To spin up a 2-Node Spring Boot Cluster behind Nginx + Redis + Angular Frontend:

```bash
docker-compose up --build
```

Access the application in your browser:
* **Frontend Application**: `http://localhost:4200`
* **Backend Load Balancer**: `http://localhost:8080/api/node-info`
* **Node 1 Direct**: `http://localhost:8081`
* **Node 2 Direct**: `http://localhost:8082`

> **Multi-Node Test**: Open two browser windows side-by-side. Inspect the "Pod: backend-node-X" pill in the header. As edits are made in Window 1 (connected to Node 1), Redis Pub/Sub will relay events to Node 2 serving Window 2 instantly!

---

### Option B: Deploy to Kubernetes Cluster

```bash
# 1. Apply Redis Stateful Deployment
kubectl apply -f k8s/redis-deployment.yaml

# 2. Deploy Horizontally Scaled Spring Boot Backend (3 Replicas)
kubectl apply -f k8s/backend-deployment.yaml

# 3. Deploy Frontend & Ingress
kubectl apply -f k8s/frontend-deployment.yaml
kubectl apply -f k8s/ingress.yaml
kubectl apply -f k8s/hpa.yaml
```

Check scaling status:
```bash
kubectl get pods -l app=synccraft-backend
kubectl get hpa synccraft-backend-hpa
```

---

## 💡 System Design Interview Questions & Talking Points

### 1. *Why Operational Transformation (OT) over Simple Locking or Last-Write-Wins (LWW)?*
* **Answer**: Last-Write-Wins causes massive data loss in text collaboration because overwriting entire documents destroys concurrent edits. Simple locking blocks users from typing concurrently. OT allows zero-latency local typing while mathematically transforming character positions on server reconciliation so all clients converge to the exact same state deterministically.

### 2. *How does Redis Pub/Sub solve WebSocket horizontal pod scaling?*
* **Answer**: WebSockets establish persistent TCP connections bound to a specific backend instance. If Client A is connected to Pod 1 and Client B is connected to Pod 2, Pod 1 cannot directly emit a WebSocket frame to Client B. Redis Pub/Sub acts as a cluster-wide message bus: Pod 1 publishes the edit event to Redis, which immediately fans out to all subscribed pods. Each pod then pushes the event down its local WebSocket connections.

### 3. *How do you handle out-of-order packets or network latency spikes?*
* **Answer**: Each operation carries a `clientVersion` tag. The server maintains an operation history buffer for each room. When an incoming operation arrives with `clientVersion = 5` but the server is at `serverVersion = 8`, the server transforms the incoming operation against the 3 operations applied between version 5 and 8 before applying it to the canonical state.

---

## 🧪 Verification & Testing

Run backend JUnit 5 unit tests for OT algorithm correctness:

```bash
cd backend
./mvnw test
```

Expected Output:
```
[INFO] Running com.synccraft.OperationalTransformationServiceTest
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.452 s
[INFO] BUILD SUCCESS
```

---

## 📜 License
Distributed under the MIT License.
