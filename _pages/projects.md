---
layout: page
title: projects
permalink: /projects/
description:
nav: true
nav_order: 3
---

<div class="projects">
  <h2 class="category" id="fun">fun</h2>
  <div class="row row-cols-1 row-cols-md-3">
    {% assign sorted_projects = site.projects | sort: "importance" %}
    {% for project in sorted_projects %}
      {% include projects.liquid %}
    {% endfor %}
  </div>
</div>
