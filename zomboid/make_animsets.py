"""Writes the animation overlays that make the neighbor move like a person rather than a zombie."""
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "HamiltonBlackoutTest", "42", "media", "AnimSets", "zombie")
CLIPS = {"idle": ("Bob_Idle", "true", 10), "walk": ("Bob_Walk", "true", 10),
         "run": ("Bob_Run", "true", 11), "swing": ("Bob_Attack1Hand01_Hit", "false", 19)}
STATES = ["idle", "zombieidle", "walktoward", "walktowards", "pathfind", "lunge", "attack"]


def condition(name, value):
    return (f"\t<m_Conditions>\n\t\t<m_Name>{name}</m_Name>\n\t\t<m_Type>STRING</m_Type>\n"
            f"\t\t<m_StringValue>{value}</m_StringValue>\n\t</m_Conditions>\n")


for state in STATES:
    os.makedirs(os.path.join(ROOT, state), exist_ok=True)
    for mode, (clip, looped, priority) in CLIPS.items():
        name = f"hb_{mode}_{state}"
        with open(os.path.join(ROOT, state, name + ".xml"), "w", newline="\n") as f:
            f.write('<?xml version="1.0" encoding="utf-8"?>\n<animNode>\n'
                    f"\t<m_Name>{name}</m_Name>\n\t<m_AnimName>{clip}</m_AnimName>\n\t<m_Looped>{looped}</m_Looped>\n"
                    f"\t<m_BlendTime>0.15</m_BlendTime>\n\t<m_Priority>{priority}</m_Priority>\n"
                    + condition("HBNPC", "true") + condition("HBAnim", mode) + "</animNode>\n")
