#!/usr/bin/env python3
"""
WPipe-compliant orchestration entrypoint for wPokemon Kids Arena QA.
"""

import sys
from scripts.qa_arena_suite import run_qa_suite
from states.qa_state import ArenaQAState


def main() -> int:
    state = ArenaQAState(
        host=sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1",
        port=int(sys.argv[2]) if len(sys.argv) > 2 else 47851,
    )
    return run_qa_suite(state.host, state.port)


if __name__ == "__main__":
    sys.exit(main())
