<?php
// This file is part of the Bloomy Marsh theme for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace theme_bloomymarsh\output;

/**
 * Small helpers the visitor-facing templates call as {{output.*}}.
 *
 * @package   theme_bloomymarsh
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class core_renderer extends \theme_boost\output\core_renderer {
    /**
     * True for people only looking around (not logged in, or the guest account).
     *
     * @return bool
     */
    public function is_visitor(): bool {
        return theme_bloomymarsh_is_visitor();
    }

    /**
     * "Hello, Name" from the name given at the door; plain text, the template escapes it.
     *
     * @return string
     */
    public function visitor_greeting(): string {
        $name = theme_bloomymarsh_visitor_name();
        return $name === null ? get_string('hellovisitor', 'theme_bloomymarsh') : get_string('hello', 'theme_bloomymarsh', $name);
    }

    /**
     * Marks visitor pages so the stylesheet can take the LMS chrome away.
     *
     * @param string|array $additionalclasses
     * @return string
     */
    public function body_attributes($additionalclasses = []) {
        if (!is_array($additionalclasses)) {
            $additionalclasses = explode(' ', $additionalclasses);
        }
        if ($this->is_visitor()) {
            $additionalclasses[] = 'bm-visitor';
        }
        return parent::body_attributes($additionalclasses);
    }

    /**
     * What the entrance says is done with the name: depends on whether visitor analytics is installed.
     *
     * @return string
     */
    protected function door_note(): string {
        if (class_exists('\\local_bmanalytics\\tracker')) {
            return get_string('doornote', 'local_bmanalytics', \local_bmanalytics\tracker::retention_days());
        }
        return get_string('namenote', 'theme_bloomymarsh');
    }

    /**
     * The name entrance, for visitors who have not given a name yet.
     *
     * @return string
     */
    public function name_door(): string {
        $type = $this->page->pagetype;
        $content = $type === 'site-index' || str_starts_with($type, 'course-view-') || preg_match('/^mod-[a-z0-9_]+-view$/', $type);
        if (!$content || !theme_bloomymarsh_is_visitor() || theme_bloomymarsh_visitor_name() !== null) {
            return '';
        }
        $form = \html_writer::tag('form',
            \html_writer::tag('label', get_string('yourname', 'theme_bloomymarsh'), ['for' => 'bm-name', 'class' => 'bm-door-label',
                'id' => 'bm-door-title']) .
            \html_writer::empty_tag('input', ['type' => 'text', 'name' => 'name', 'id' => 'bm-name', 'maxlength' => 40,
                'required' => 'required', 'autocomplete' => 'given-name', 'class' => 'bm-input', 'autofocus' => 'autofocus',
                'aria-describedby' => 'bm-door-note']) .
            \html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()]) .
            // Back to this page after the name, and which project they landed on (for the analytics).
            \html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'return', 'value' => $this->page->url->out(false)]) .
            \html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'course', 'value' => $this->page->course->id]) .
            \html_writer::tag('button', get_string('enter', 'theme_bloomymarsh'), ['type' => 'submit', 'class' => 'bm-pill']) .
            \html_writer::tag('p', $this->door_note(), ['id' => 'bm-door-note', 'class' => 'bm-door-note']),
            ['method' => 'post', 'action' => (new \core\url('/theme/bloomymarsh/enter.php'))->out(false), 'class' => 'bm-door-form']);
        return \html_writer::tag('dialog', $form, ['class' => 'bm-door', 'id' => 'bm-door', 'open' => 'open',
            'aria-labelledby' => 'bm-door-title']);
    }

    /**
     * Adds the name entrance (a modal dialog) at the top of the page. (Boost prints the end-of-body
     * HTML inside its footer popover, which visitors' pages hide.)
     *
     * @return string
     */
    public function standard_top_of_body_html() {
        $door = $this->name_door();
        if ($door) {
            $this->page->requires->js_init_code('(function(d) { if (d && d.showModal) { d.close(); d.showModal(); } })' .
                '(document.getElementById("bm-door"));');
        }
        return parent::standard_top_of_body_html() . $door;
    }

    /**
     * Under a course page: the "Do you think...?" block (likes and discussion, when local_bmreact is
     * installed), and the script that turns links to embeddable sites into frames.
     *
     * @param bool $onlyifnotcalledbefore
     * @return string
     */
    public function course_content_footer($onlyifnotcalledbefore = false) {
        $html = parent::course_content_footer($onlyifnotcalledbefore);
        if (!str_starts_with($this->page->pagetype, 'course-view-') || $this->page->course->id == SITEID) {
            return $html;
        }
        $this->page->requires->js_init_code(self::EMBED_JS);
        if ($this->is_visitor()) {
            $this->page->requires->js_init_code(self::TOC_JS);
        }
        // A course tagged "Coming soon" has nothing to react to yet.
        $soon = array_filter(\core_tag_tag::get_item_tags_array('core', 'course', $this->page->course->id),
            fn($t) => strcasecmp($t, 'Coming soon') === 0);
        if (!$soon && class_exists('\\local_bmreact\\widget')) {
            $html .= \local_bmreact\widget::render($this->page->course);
        }
        return $html;
    }

    /**
     * Visitors' left column: the page's own headings, each a jump link; the one being read is marked.
     */
    const TOC_JS = <<<'JS'
(function() {
    var drawer = document.querySelector('.drawer-left .drawercontent');
    var heads = [].slice.call(document.querySelectorAll('.course-content .summarytext h3, .course-content .summarytext h4, #bm-react > h3'));
    if (!drawer || !heads.length) { return; }
    var nav = document.createElement('nav'), list = document.createElement('ol'), links = [];
    nav.className = 'bm-toc';
    nav.setAttribute('aria-label', 'On this page');
    heads.forEach(function(h, i) {
        h.id = h.id || 'bm-part-' + (i + 1);
        var li = document.createElement('li'), a = document.createElement('a');
        if (h.tagName === 'H3' && h.closest('.summarytext')) { li.className = 'bm-toc-part'; }
        a.href = '#' + h.id;
        a.textContent = h.textContent;
        li.appendChild(a);
        list.appendChild(li);
        links.push(a);
    });
    nav.appendChild(list);
    drawer.appendChild(nav);
    if (!('IntersectionObserver' in window)) { return; }
    var mark = function(id) {
        links.forEach(function(a) { a.toggleAttribute('aria-current', a.hash === '#' + id); });
    };
    var seen = new IntersectionObserver(function(entries) {
        entries.forEach(function(e) { if (e.isIntersecting) { mark(e.target.id); } });
    }, {rootMargin: '0px 0px -70% 0px'});
    heads.forEach(function(h) { seen.observe(h); });
})();
JS;

    /**
     * A link alone in its paragraph, to a site on this list, becomes a framed embed with a full-screen
     * button. Only sites that allow framing are listed; anything else stays a link (nothing is bypassed).
     */
    const EMBED_JS = <<<'JS'
(function() {
    var rules = [
        [/^https:\/\/(www\.)?youtube\.com\/watch\?.*v=([\w-]{11})/, function(m) { return 'https://www.youtube-nocookie.com/embed/' + m[2]; }],
        [/^https:\/\/youtu\.be\/([\w-]{11})/, function(m) { return 'https://www.youtube-nocookie.com/embed/' + m[1]; }],
        [/^https:\/\/www\.figma\.com\/(deck|file|design|proto|board)\//, function(m, u) { return 'https://www.figma.com/embed?embed_host=share&url=' + encodeURIComponent(u); }],
        [/^https:\/\/www\.canva\.com\/design\/[\w-]+\/[\w-]+\/view/, function(m, u) { return u.split('?')[0] + '?embed'; }],
        [/^https:\/\/docs\.google\.com\/presentation\/d\/e\/[\w-]+\/pub(embed)?\b/, function(m, u) { return u.replace('/pub?', '/pubembed?'); }],
        [/^https:\/\/docs\.google\.com\/presentation\/d\/([\w-]+)/, function(m) { return 'https://docs.google.com/presentation/d/' + m[1] + '/embed'; }],
        [/^https:\/\/bloomymarsh\.github\.io\/sign-your-name\//, function(m, u) { return u; }, 'camera'],
        [/^https:\/\/bloomymarsh\.github\.io\//, function(m, u) { return u; }],
        [/^https:\/\/[\w-]+\.replit\.app\//, function(m, u) { return u; }, 'camera; microphone']
    ];
    document.querySelectorAll('.course-section .summarytext p > a:only-child').forEach(function(a) {
        if (a.parentNode.textContent.trim() !== a.textContent.trim()) { return; }
        for (var i = 0; i < rules.length; i++) {
            var m = a.href.match(rules[i][0]);
            if (!m) { continue; }
            var box = document.createElement('div'), f = document.createElement('iframe'), b = document.createElement('button');
            box.className = 'bm-embed';
            f.src = rules[i][1](m, a.href);
            f.title = a.textContent;
            f.loading = 'lazy';
            f.allowFullscreen = true;
            f.setAttribute('allow', 'fullscreen; autoplay; encrypted-media; picture-in-picture' + (rules[i][2] ? '; ' + rules[i][2] : ''));
            f.referrerPolicy = 'strict-origin-when-cross-origin';
            b.type = 'button';
            b.className = 'bm-embed-full';
            b.textContent = 'Full screen';
            b.addEventListener('click', function() { (box.requestFullscreen || box.webkitRequestFullscreen).call(box); });
            box.appendChild(f);
            box.appendChild(b);
            a.parentNode.parentNode.insertBefore(box, a.parentNode);
            a.parentNode.classList.add('bm-embed-link');  // the plain link stays, for when the site refuses the frame
            break;
        }
    });
})();
JS;

    /**
     * The portfolio landing page.
     *
     * @return string
     */
    public function portfolio_url(): string {
        return theme_bloomymarsh_portfolio_url();
    }

    /**
     * The catalogue (site home).
     *
     * @return string
     */
    public function catalogue_url(): string {
        return (new \core\url('/'))->out(false);
    }
}
