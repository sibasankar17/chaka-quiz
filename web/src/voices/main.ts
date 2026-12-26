// For the developer: listen to every line of the quiz and mark what has to be made again. Only the dev server has this page.
import { mount } from "svelte";
import { quiz } from "../handed";
import Voices from "./Voices.svelte";
import "../organiser/organiser.css";
import "./voices.css";

document.title = `${quiz.title} · Voices`;
document.documentElement.style.setProperty("--page", quiz.page.colour);
for (const f of quiz.page.preload) new FontFace("quiz", `url(${JSON.stringify(new URL(f, document.baseURI).href)})`).load().then(x => document.fonts.add(x), () => {});
mount(Voices, { target: document.body });
