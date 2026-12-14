# Lab 5 — Kafka messaging

Backend is the producer; consumer is a separate C# console service. After an expense is saved, backend publishes its ID and amount to `expenses`. Consumer parses JSON and prints a notification. No frontend changes. Kafka runs in single-node KRaft mode (no ZooKeeper).

## Docker (PowerShell, project root)

```powershell
docker compose up -d --build
docker compose logs -f consumer
```

Open http://localhost:3000. Create/join a group, add a member, add an expense. Expect `Notification: expense #1 added: 12000 AMD` (ID may differ). Stop with `docker compose down` (do not add `-v` if preserving SQL data).

## Kubernetes (PowerShell, project root)

Start Docker Desktop (Linux containers). Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\k8s\deploy.ps1
minikube kubectl -- -n splitexpenses get pods
minikube kubectl -- -n splitexpenses rollout status deployment/backend --timeout=600s
minikube kubectl -- -n splitexpenses rollout status deployment/kafka --timeout=300s
minikube service frontend -n splitexpenses --url
```

Keep the service terminal open. Open the displayed URL. In another terminal:

```powershell
minikube kubectl -- -n splitexpenses logs -f deployment/consumer
```

Add an expense after Kafka is ready. Five pods are expected: frontend, backend, sqlserver-0, kafka, consumer. Consumer does not need a Kubernetes Service because it initiates outbound connections. SQL StatefulSet/PVC and existing secret are retained. Docker and Kubernetes databases are separate. Kafka storage is ephemeral; no authentication or production delivery guarantees. If Kafka delivery fails, expense remains saved and backend logs the failure; add a new expense after Kafka is ready. No real SMS/email is sent.

The original README describes the application; use this file for current deployment instructions. Runtime validation requires Docker/Minikube.
