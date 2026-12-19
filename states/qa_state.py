from dataclasses import dataclass


@dataclass
class ArenaQAState:
    host: str = "127.0.0.1"
    port: int = 47851
    completed_steps: int = 0
    failed_steps: int = 0
