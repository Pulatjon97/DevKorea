import { JobsInquiry } from '../../libs/dto/job/job.input';
import { JobStatus } from '../../libs/enums/job.enum';
import { KOREAN_LEVEL_ORDER } from '../../libs/enums/member.enum';
import { escapeRegex, shapeIntoMongoObjectId } from '../../libs/config';
import { T } from '../../libs/types/common';

/**
 * Turns the public job search input into a MongoDB $match.
 * Kept as a pure function so it is easy to unit test.
 */
export const buildJobsMatch = (search: JobsInquiry['search'], now: Date = new Date()): T => {
	const match: T = {
		jobStatus: JobStatus.ACTIVE,
		// hide jobs whose deadline passed but the scheduler has not closed yet
		$or: [{ jobDeadline: { $exists: false } }, { jobDeadline: null }, { jobDeadline: { $gte: now } }],
	};
	if (!search) return match;

	const {
		memberId,
		text,
		categoryList,
		typeList,
		levelList,
		locationList,
		workModeList,
		skillList,
		salaryRange,
		visaSponsor,
		myKoreanLevel,
		myExperience,
	} = search;

	if (memberId) match.memberId = shapeIntoMongoObjectId(memberId);
	if (text) match.jobTitle = { $regex: new RegExp(escapeRegex(text), 'i') };
	if (categoryList?.length) match.jobCategory = { $in: categoryList };
	if (typeList?.length) match.jobType = { $in: typeList };
	if (levelList?.length) match.jobLevel = { $in: levelList };
	if (locationList?.length) match.jobLocation = { $in: locationList };
	if (workModeList?.length) match.jobWorkMode = { $in: workModeList };
	if (skillList?.length) match.jobSkills = { $in: skillList };
	if (visaSponsor === true) match.jobVisaSponsor = true;

	// salary ranges overlap when job.min <= wanted.end AND job.max >= wanted.start
	if (salaryRange) {
		match.jobSalaryMin = { $lte: salaryRange.end };
		match.jobSalaryMax = { $gte: salaryRange.start };
	}

	// "my Korean level is BASIC" -> show jobs that need NONE or BASIC
	if (myKoreanLevel) {
		const allowed = KOREAN_LEVEL_ORDER.slice(0, KOREAN_LEVEL_ORDER.indexOf(myKoreanLevel) + 1);
		match.jobKoreanLevel = { $in: allowed };
	}

	if (myExperience !== undefined && myExperience !== null) match.jobExperienceMin = { $lte: myExperience };

	return match;
};
