---
name: playful-personal-web
description: Design or redesign expressive personal websites and portfolios with original typography, playful navigation, and lightweight interactions. Use when asked for a distinctive visual direction or interactive feature for a personal site.
---

# Playful personal websites

Start with something specific to the person, such as a favorite object, a research method, a recurring phrase, or an illustration they made. Pick one visual idea that grows from it and describe how it will shape type, layout, and interaction. For this site, a color experiment inspired by Metamer Finder or a marginalia treatment for course notes could give the design a reason to exist.

## Design the first screen

- Make the person's name and what they do easy to find. Give one expressive element enough space to set the tone.
- Let content choose the form. A course log might use a semester index, research might read like annotated papers, and a project could open with a tiny demo. Reuse type, spacing, and color across those forms.
- If the design feels interchangeable with another portfolio, change the central visual idea before polishing the spacing. Avoid filling space with badges, generic cards, and decorative labels.

## Add one thing to play with

Choose an interaction the visitor can understand quickly. A theme switch could change an illustrated sky, a project drawing could reveal annotations, or a pair of swatches could open a small color experiment. Define its resting, focused, active, and reduced-motion states before implementing it. Keep the content browsable through ordinary links and make any pointer interaction usable by keyboard and touch.

Prefer CSS for simple effects and a small JavaScript module for state. Use movement to clarify a transition or reward a deliberate action. Reserve space for graphics to avoid layout shifts, and give continuous motion a quiet or paused state. Add libraries only when the feature calls for them.

## Work in this repository

Use the existing Jekyll pages, Liquid templates, and Sass for incremental changes. Preserve routes and authored content unless the user requests changes to them. Use `npm run dev` to check a narrow phone viewport and a desktop viewport. Test keyboard navigation, reduced motion, and the layout with an interaction blocked or unavailable. Check the longest course or research page as well as the homepage.

## References

- [Shira Rubin's personal site](https://www.shirarubin.com/) is the user's reference for a playful portfolio. Observe how transitions and optional interactions contribute to its character. Build a distinct visual idea using this site's own content and assets.
- [Anthropic's Frontend Design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) is a reference for choosing a visual direction and catching template defaults.
- [Vercel's Web Interface Guidelines](https://vercel.com/design/guidelines) cover keyboard behavior, motion preferences, and performance checks.
