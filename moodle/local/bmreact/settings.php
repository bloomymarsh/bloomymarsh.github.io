<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Admin pages and settings.
 *
 * @package   local_bmreact
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$ADMIN->add('reports', new admin_externalpage('local_bmreact', get_string('moderate', 'local_bmreact'),
    new moodle_url('/local/bmreact/moderate.php'), 'local/bmreact:moderate'));

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_bmreact_settings', get_string('pluginname', 'local_bmreact'));
    $settings->add(new admin_setting_configselect('local_bmreact/moderation', get_string('moderation', 'local_bmreact'),
        get_string('moderation_desc', 'local_bmreact'), 'publish',
        ['review' => get_string('moderation_review', 'local_bmreact'),
         'publish' => get_string('moderation_publish', 'local_bmreact')]));
    $settings->add(new admin_setting_configtext('local_bmreact/prompt', get_string('prompt', 'local_bmreact'),
        get_string('prompt_desc', 'local_bmreact'), get_string('defaultprompt', 'local_bmreact'), PARAM_TEXT));
    $ADMIN->add('localplugins', $settings);
}
