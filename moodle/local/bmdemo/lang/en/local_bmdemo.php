<?php
// This file is part of the Bloomy Marsh portfolio for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Strings for local_bmdemo.
 *
 * @package   local_bmdemo
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['busy'] = 'Too many demos have started from your network in the last hour. Please try again later.';
$string['cleanup'] = 'Delete expired demo learners';
$string['displayname'] = 'Name to show (optional)';
$string['enabled'] = 'Allow demo learners';
$string['enabled_desc'] = 'Visitors can start a SCORM activity in a visible course with a temporary account of their own. No email or password is asked for.';
$string['intro'] = 'Starting the activity creates a temporary learner just for you, so your progress and score are saved separately from other visitors. It is deleted automatically after {$a} hours. No email or password needed.';
$string['notavailable'] = 'This activity cannot be tried as a demo.';
$string['perhour'] = 'Demos per network per hour';
$string['perhourtotal'] = 'Demos per hour, all visitors';
$string['pluginname'] = 'Demo learners';
$string['privacy:metadata:local_bmdemo_user'] = 'Temporary demo learner accounts.';
$string['privacy:metadata:local_bmdemo_user:expires'] = 'When the account is deleted.';
$string['privacy:metadata:local_bmdemo_user:iphash'] = 'A salted hash of the visitor network address, used only to limit how many demos start per hour.';
$string['privacy:metadata:local_bmdemo_user:timecreated'] = 'When the account was created.';
$string['roledescription'] = 'Temporary visitor trying a demo activity. Like a student, but cannot see who else is in the course.';
$string['rolename'] = 'Demo learner';
$string['retentionhours'] = 'Keep demo learners for (hours)';
$string['start'] = 'Start the activity';
$string['visitor'] = 'Visitor';
