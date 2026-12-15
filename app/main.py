from fastapi import FastAPI

app = FastAPI(
    title="Adaptive Cloud Benchmark API",
    version="0.1.0"
)


@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/benchmark")
def benchmark():
    result = sum(i * i for i in range(1, 100_001))
    return {"result": result}