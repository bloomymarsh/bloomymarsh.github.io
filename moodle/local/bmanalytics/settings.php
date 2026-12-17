<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Admin pages and settings.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$ADMIN->add('reports', new admin_externalpage('local_bmanalytics', get_string('pluginname', 'local_bmanalytics'),
    new moodle_url('/local/bmanalytics/index.php'), 'local/bmanalytics:view'));

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_bmanalytics_settings', get_string('pluginname', 'local_bmanalytics'));
    $settings->add(new admin_setting_configtext('local_bmanalytics/retentiondays', get_string('retentiondays', 'local_bmanalytics'),
        get_string('retentiondays_desc', 'local_bmanalytics'), 180, PARAM_INT));
    $ADMIN->add('localplugins', $settings);
}
