<?php
// This file is part of the Bloomy Marsh portfolio analytics for Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

/**
 * Strings for local_bmanalytics.
 *
 * @package   local_bmanalytics
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['activefor'] = 'active {$a}';
$string['activetotal'] = '{$a} active in total';
$string['apply'] = 'Apply';
$string['back'] = 'Back to the overview';
$string['beforesections'] = 'Before the first section';
$string['bmanalytics:delete'] = 'Delete a portfolio visitor\'s analytics records';
$string['bmanalytics:view'] = 'View portfolio visitor analytics';
$string['c_engagement'] = 'Active time per visitor, by project';
$string['c_engagement_cap'] = 'Measured: seconds with the tab visible and input in the last minute, divided by the project\'s visitors.';
$string['c_popular'] = 'Most opened projects';
$string['c_popular_cap'] = 'Times each project page was opened in this period.';
$string['c_return'] = 'How often visitors come back';
$string['c_return_cap'] = 'Visitors active in this period, by their number of visits up to its end.';
$string['c_scroll'] = 'How far down the page';
$string['c_scroll_cap'] = 'Share of this project\'s page views that reached each depth.';
$string['c_sections'] = 'Who reaches each section';
$string['c_sections_cap'] = 'Share of this project\'s visitors who had the section on screen for at least 1.5 seconds. Opening the project is not counted as reading it.';
$string['c_traffic'] = 'Visits per day';
$string['c_traffic_cap'] = 'A visit ends after 30 minutes without activity.';
$string['daterange'] = 'Date range';
$string['delete'] = 'Delete this visitor\'s records';
$string['deleteconfirm'] = 'Delete every analytics record of {$a}? This cannot be undone.';
$string['deleted'] = 'The visitor\'s records were deleted.';
$string['doornote'] = 'Your name and a random browser ID are kept for {$a} days so I can see which projects are read. No account is made. No IP address is kept.';
$string['ev_activity_view'] = 'Opened “{$a->place}” in {$a->project}';
$string['ev_catalogue_view'] = 'Looked at the project catalogue';
$string['ev_course_exit'] = 'Left {$a->project} at “{$a->place}”';
$string['ev_course_view'] = 'Opened {$a->project}';
$string['ev_portfolio_entry'] = 'Entered their name at the portfolio entrance';
$string['ev_portfolio_exit'] = 'Last activity of this visit';
$string['ev_section_view'] = 'Read “{$a->place}” in {$a->project}';
$string['identitynote'] = 'A visitor is a browser that entered a name at the entrance, recognised by a random first-party cookie kept for {$a} days. The name is what the visitor typed and is not verified. Clearing cookies or changing device shows up as a new visitor. The ID is an analytics label, never a login.';
$string['inferred'] = 'inferred';
$string['intro'] = 'Every figure below comes from recorded visitor events in the selected period. Nothing is estimated except where marked “inferred”.';
$string['journey'] = 'Journey of {$a}';
$string['linkout'] = 'link opens outside this site; only the click is known';
$string['m_active'] = 'Average active time per visit';
$string['m_avgengaged'] = 'Average active time per visitor';
$string['m_avgprojects'] = 'Projects explored per visitor';
$string['m_duration'] = 'Average visit length';
$string['m_exit'] = 'Most common exit point';
$string['m_final'] = 'Reached the final section';
$string['m_least'] = 'Least read section';
$string['m_most'] = 'Most read section';
$string['m_mostengaged'] = 'Most engaged project';
$string['m_mostviewed'] = 'Most viewed project';
$string['m_progress'] = 'Average progress';
$string['m_returning'] = 'Returning visitors';
$string['m_returning_note'] = 'two visits or more';
$string['m_views'] = 'Project views';
$string['m_visitors'] = 'Unique visitors';
$string['m_visits'] = 'Visits';
$string['measured'] = 'measured';
$string['nexits'] = '{$a} exits';
$string['nodata'] = 'No recorded activity in this period.';
$string['nviews'] = '{$a} views';
$string['nvisits'] = '{$a} visits';
$string['onevisit'] = '1 visit';
$string['ofvisitors'] = 'of {$a} visitors';
$string['p_progress_note'] = 'sections read ÷ sections in the project';
$string['p_returning_note'] = 'opened it in two visits or more';
$string['peak'] = 'peak {$a}';
$string['pluginname'] = 'Portfolio Visitor Analytics';
$string['privacy:metadata:local_bma_event'] = 'What a portfolio visitor did: pages, sections and links opened, scroll depth and active time.';
$string['privacy:metadata:local_bma_event:timecreated'] = 'When it happened.';
$string['privacy:metadata:local_bma_event:type'] = 'Kind of event.';
$string['privacy:metadata:local_bma_event:value'] = 'Seconds of active time, scroll percentage, or a revisit flag.';
$string['privacy:metadata:local_bma_session'] = 'Visits of a portfolio visitor.';
$string['privacy:metadata:local_bma_session:engaged'] = 'Active seconds in the visit.';
$string['privacy:metadata:local_bma_session:started'] = 'Start of the visit.';
$string['privacy:metadata:local_bma_visitor'] = 'A browser that entered a name at the portfolio entrance. It is not linked to a Moodle account: all visitors share the guest user, so these records cannot be found by a Moodle user data request; an administrator deletes them per visitor from the analytics page, and they are removed automatically after the retention period.';
$string['privacy:metadata:local_bma_visitor:name'] = 'The name the visitor typed.';
$string['privacy:metadata:local_bma_visitor:vidhash'] = 'A hash of the random ID in the visitor\'s cookie.';
$string['projectnote'] = 'Sections are counted when at least half of one (or half the screen, for long sections) stayed in view for 1.5 seconds. Links that open another site record the click only. The exit point is the last section on screen when the page was closed or left.';
$string['purge'] = 'Delete portfolio analytics older than the retention period';
$string['rangefrom'] = 'From';
$string['range_30d'] = 'Last 30 days';
$string['range_7d'] = 'Last 7 days';
$string['range_all'] = 'All time';
$string['range_today'] = 'Today';
$string['rangeto'] = 'to';
$string['retentiondays'] = 'Keep analytics for (days)';
$string['retentiondays_desc'] = 'Visitors not seen for this many days are deleted with their visits and events. The visitor cookie expires after the same time.';
$string['revisit'] = 'revisit';
$string['scrolledto'] = 'scrolled to {$a} %';
$string['search'] = 'Search name or ID';
$string['t_engaged'] = 'Total engagement';
$string['t_first'] = 'First visit';
$string['t_id'] = 'Visitor ID';
$string['t_last'] = 'Last active';
$string['frontpage'] = 'Front page (all courses)';
$string['t_courses'] = 'Courses visited';
$string['t_landed'] = 'Landed on';
$string['t_lastposition'] = 'Last position';
$string['t_lastproject'] = 'Last project';
$string['t_projects'] = 'Projects opened';
$string['t_visitor'] = 'Visitor';
$string['t_visits'] = 'Visits';
$string['type_activity_view'] = 'activity';
$string['type_catalogue_view'] = 'catalogue';
$string['type_course_exit'] = 'exit';
$string['type_course_view'] = 'project';
$string['type_portfolio_entry'] = 'entry';
$string['type_section_view'] = 'section';
$string['visitn'] = 'Visit {$a->n} · {$a->date}';
$string['visitormeta'] = 'Visitor ID {$a->id} · first seen {$a->first} · last active {$a->last}';
$string['visitors'] = 'Visitors';
$string['visitsummary'] = '{$a->span} from first to last event · {$a->active} active';
