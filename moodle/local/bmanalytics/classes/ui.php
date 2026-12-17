<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace local_bmanalytics;

use html_writer;

/**
 * Small drawing helpers: figure tiles, bar rows and a line chart in plain HTML and SVG.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class ui {
    /**
     * Header with the section navigation and date filter.
     *
     * @param report $report
     * @param \core\url $url page URL without filter params
     * @return string
     */
    public static function filter(report $report, \core\url $url): string {
        $links = '';
        foreach (['today', '7d', '30d', 'all'] as $key) {
            $links .= html_writer::link(new \core\url($url, ['range' => $key]), get_string('range_' . $key, 'local_bmanalytics'),
                ['class' => 'bma-range' . ($report->range === $key ? ' is-on' : ''),
                 'aria-current' => $report->range === $key ? 'true' : null]);
        }
        $hidden = '';
        foreach ($url->params() as $k => $v) {
            $hidden .= html_writer::empty_tag('input', ['type' => 'hidden', 'name' => $k, 'value' => $v]);
        }
        $custom = $report->range === 'custom';
        $form = html_writer::tag('form',
            $hidden . html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'range', 'value' => 'custom']) .
            html_writer::tag('label', get_string('rangefrom', 'local_bmanalytics') . ' ' . html_writer::empty_tag('input', ['type' => 'date', 'name' => 'from',
                'value' => $custom ? report::day($report->from) : '', 'required' => 'required'])) .
            html_writer::tag('label', get_string('rangeto', 'local_bmanalytics') . ' ' . html_writer::empty_tag('input', ['type' => 'date', 'name' => 'to',
                'value' => $custom ? report::day($report->to - 1) : '', 'required' => 'required'])) .
            html_writer::tag('button', get_string('apply', 'local_bmanalytics'), ['type' => 'submit',
                'class' => 'bma-range' . ($custom ? ' is-on' : '')]),
            ['method' => 'get', 'action' => $url->out_omit_querystring(), 'class' => 'bma-custom']);
        return html_writer::div(html_writer::tag('nav', $links, ['aria-label' => get_string('daterange', 'local_bmanalytics')]) .
            $form, 'bma-filter');
    }

    /**
     * A row of figures.
     *
     * @param array $tiles each [label, value, note]
     * @return string
     */
    public static function tiles(array $tiles): string {
        $out = '';
        foreach ($tiles as [$label, $value, $note]) {
            $out .= html_writer::tag('div', html_writer::tag('dt', $label) . html_writer::tag('dd', $value, ['class' => 'bma-value']) .
                ($note ? html_writer::tag('dd', $note, ['class' => 'bma-note']) : ''), ['class' => 'bma-tile']);
        }
        return html_writer::tag('dl', $out, ['class' => 'bma-tiles']);
    }

    /**
     * A figure with a title and a caption.
     *
     * @param string $title
     * @param string $body
     * @param string $caption
     * @return string
     */
    public static function figure(string $title, string $body, string $caption = ''): string {
        return html_writer::tag('figure', html_writer::tag('h3', $title) . $body .
            ($caption ? html_writer::tag('figcaption', $caption) : ''), ['class' => 'bma-figure']);
    }

    /**
     * Horizontal bars, one per row.
     *
     * @param array $rows each [label (HTML), number, shown value]
     * @param float|null $max scale; the largest value when null
     * @return string
     */
    public static function bars(array $rows, ?float $max = null): string {
        if (!$rows) {
            return html_writer::tag('p', get_string('nodata', 'local_bmanalytics'), ['class' => 'bma-empty']);
        }
        $max = $max ?? max(array_map(fn($r) => $r[1], $rows));
        $out = '';
        foreach ($rows as [$label, $n, $shown]) {
            $pct = $max > 0 ? round(100 * $n / $max, 1) : 0;
            $out .= html_writer::tag('li', html_writer::span($label, 'bma-bar-label') .
                html_writer::span(html_writer::span('', 'bma-bar-fill', ['style' => "width: {$pct}%"]), 'bma-bar-track') .
                html_writer::span($shown, 'bma-bar-value'));
        }
        return html_writer::tag('ul', $out, ['class' => 'bma-bars']);
    }

    /**
     * Line chart of counts per day, with a data table for screen readers.
     *
     * @param array $days Y-m-d => count
     * @param string $label
     * @return string
     */
    public static function line(array $days, string $label): string {
        if (!array_sum($days)) {
            return html_writer::tag('p', get_string('nodata', 'local_bmanalytics'), ['class' => 'bma-empty']);
        }
        $w = 600;
        $h = 160;
        $n = count($days);
        $max = max($days);
        $points = [];
        $i = 0;
        foreach ($days as $count) {
            $x = $n > 1 ? round($i * $w / ($n - 1), 1) : $w / 2;
            $y = round($h - 8 - ($h - 24) * $count / $max, 1);
            $points[] = "$x,$y";
            $i++;
        }
        $keys = array_keys($days);
        $svg = '<svg class="bma-line" viewBox="0 0 ' . $w . ' ' . $h . '" preserveAspectRatio="none" aria-hidden="true">' .
            '<line x1="0" x2="' . $w . '" y1="' . ($h - 8) . '" y2="' . ($h - 8) . '" class="bma-axis"/>' .
            '<polyline points="' . implode(' ', $points) . '"/>' .
            ($n <= 31 ? implode('', array_map(fn($p) => '<circle cx="' . explode(',', $p)[0] . '" cy="' . explode(',', $p)[1] .
                '" r="3"/>', $points)) : '') . '</svg>';
        $scale = html_writer::div(html_writer::span(userdate(report::parse_day($keys[0]), get_string('strftimedateshort'))) .
            html_writer::span(get_string('peak', 'local_bmanalytics', $max)) .
            html_writer::span(userdate(report::parse_day(end($keys)), get_string('strftimedateshort'))), 'bma-line-scale');
        $rows = '';
        foreach ($days as $day => $count) {
            $rows .= html_writer::tag('tr', html_writer::tag('th', $day, ['scope' => 'row']) . html_writer::tag('td', $count));
        }
        $table = html_writer::tag('table', html_writer::tag('caption', $label) . $rows, ['class' => 'sr-only']);
        return $svg . $scale . $table;
    }
}
