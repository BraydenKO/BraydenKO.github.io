---
layout: page
title: Projects
permalink: /projects/
description:
nav: true
nav_order: 3
---

<div class="worktable" markdown="0">
<section><h2><a href="/projects/ghe-interlinear/">Greek–Hebrew–English Interlinear</a></h2>
<div class="manuscript specimen"><small>Genesis 1 · Verse 1</small>
<div class="word-line" dir="rtl">{% for word in site.data.worktable.verse %}<button type="button" lang="he" aria-pressed="{% if forloop.first %}true{% else %}false{% endif %}" data-greek="{{ word.gr }}" data-gloss="{{ word.en }}">{{ word.he }}</button>{% endfor %}</div>
<output class="translation" aria-live="polite"><span lang="grc" dir="ltr">{{ site.data.worktable.verse.first.gr }}</span><i>{{ site.data.worktable.verse.first.en }}</i></output>
<div class="slip-nav"><button aria-label="Previous phrase" disabled>←</button><small>Phrase <output>1</output> / 5</small><button aria-label="Next phrase">→</button></div></div>
<a href="https://braydenko.github.io/GHE-Interlinear/genesis/1/">Read Genesis 1 ↗</a></section>
<section><h2><a href="/projects/1_project/">Lexicon of Rabbinic Greek</a></h2>
<div class="dictionary specimen">
{% for entry in site.data.worktable.lexicon %}<details {% unless forloop.first %}hidden{% endunless %}><summary><small>{{ entry.source }}</small><span lang="he" dir="rtl">{{ entry.he }}</span><u>Reveal Greek source</u></summary>
<div class="greek-slip"><span lang="grc" dir="ltr">{{ entry.gr }}</span><i>{{ entry.en }}</i></div></details>{% endfor %}
<div class="slip-nav"><button aria-label="Previous entry">←</button><small>Entry <output aria-live="polite">1</output> / 15</small><button aria-label="Next entry">→</button></div></div>
<a href="https://braydenko.github.io/Jastrow-Klein-Dicts/">Browse the lexicon ↗</a></section>
<section><h2><a href="/projects/metamer_project/">Metamer Finder</a></h2>
<div class="metamer specimen"><div class="pair" role="img" aria-label="A dog photograph and its VGG16 metamer, an image of colored texture"></div>
<input type="range" min="0" max="100" value="50" aria-label="Reveal original dog photograph"><div class="pair-labels"><span>Original</span><span>VGG16 metamer</span></div></div>
<details><summary>What does the model see?</summary><p>The right-hand image was optimized to match the dog's internal representation in VGG16. The colored texture shows how differently two inputs can look to us while producing similar activations.</p></details>
<a href="https://github.com/BraydenKO/MetamerFinder">Explore Metamer Finder ↗</a></section>
</div>
<script defer src="/assets/js/worktable.js"></script>
