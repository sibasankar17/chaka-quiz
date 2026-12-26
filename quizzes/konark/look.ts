// The looks and sounds of Konark.
import type { Look } from "../../web/src/own";
import "./colours.css";
import "./theme.css";
import "./wheel.css";
import { FLAME } from "./Wheel.svelte";
import { edge } from "./edge";
import { sounds } from "./sounds";

/** An oil lamp of clay. */
const lamp = `<circle cx="28" cy="18" r="17" fill="#ffb000" opacity=".22"/><path class="fl" d="M28 1Q38 16 34 24Q28 31 22 24Q18 16 28 1z" fill="#ffb000"/><path class="fl" d="M28 11Q33 19 31 24Q28 28 25 24Q23 19 28 11z" fill="#fff3c4"/><path d="M4 28Q28 36 52 28Q48 48 28 48Q8 48 4 28z" fill="#c0603a"/><path d="M4 28Q28 36 52 28" fill="none" stroke="#f3cf7e" stroke-width="3"/><path d="M14 40Q28 45 42 40" fill="none" stroke="#f3cf7e" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/>`;

export default { sounds, mark: FLAME, edge, lamp, dawn: "lobby", gateOpens: 5200, placeName: "konark" } satisfies Look;
