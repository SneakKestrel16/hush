"""The head behind a friend's face."""

import person


def build():
    return person.build(evil=True)


APART = person.APART
SIZE = 1024
SHOTS = [((0, 1.64, 0), (0.15, 1.68, 1.4), 50), ((0, 1.64, 0.05), (0.1, 1.62, 0.95), 60), ((0, 1.6, 0.0), (0.85, 1.7, 0.6), 60), ((0, 1.6, 0.05), (0.0, 1.45, 0.8), 60)]
