from dataclasses import dataclass, field
from typing import List


@dataclass
class ArenaTestResult:
    name: str
    passed: bool
    detail: str


@dataclass
class QASummaryDTO:
    host: str
    port: int
    total: int
    passed: int
    failed: int
    results: List[ArenaTestResult] = field(default_factory=list)
