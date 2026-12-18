<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Settings for local_bmdemo.
 *
 * @package   local_bmdemo
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_bmdemo', get_string('pluginname', 'local_bmdemo'));
    $settings->add(new admin_setting_configcheckbox('local_bmdemo/enabled', get_string('enabled', 'local_bmdemo'),
        get_string('enabled_desc', 'local_bmdemo'), 1));
    $settings->add(new admin_setting_configtext('local_bmdemo/retentionhours', get_string('retentionhours', 'local_bmdemo'),
        '', 24, PARAM_INT));
    $settings->add(new admin_setting_configtext('local_bmdemo/perhour', get_string('perhour', 'local_bmdemo'), '', 5, PARAM_INT));
    $settings->add(new admin_setting_configtext('local_bmdemo/perhourtotal', get_string('perhourtotal', 'local_bmdemo'),
        '', 60, PARAM_INT));
    $ADMIN->add('localplugins', $settings);
}
