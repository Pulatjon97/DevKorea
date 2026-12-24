/** Every GraphQL operation the website uses, in one place */

const MEMBER_FIELDS = `
	_id memberType memberStatus memberFrozenUntil memberNick memberPhone memberEmail memberFullName memberImage memberDesc memberLocation
	memberTitle memberSkills memberSkillLevels { skill level } memberExperience memberKoreanLevel memberOpenToWork memberNeedsVisa memberGithub memberPortfolio
	companyName companySize companyWebsite companyIndustry
	memberJobs memberArticles memberFollowers memberFollowings memberLikes memberViews createdAt
`;

const COMPANY_MINI = `memberData { _id memberNick memberImage companyName companySize companyIndustry memberLocation }`;

const JOB_FIELDS = `
	_id jobStatus jobType jobCategory jobLevel jobLocation jobWorkMode jobTitle jobDesc jobAddress jobSkills jobBenefits
	jobSalaryMin jobSalaryMax jobExperienceMin jobKoreanLevel jobVisaSponsor jobDeadline
	jobViews jobLikes jobComments jobApplications memberId createdAt
`;

export const Q = {
	signup: `mutation ($input: MemberInput!) { signup(input: $input) { ${MEMBER_FIELDS} accessToken } }`,
	login: `mutation ($input: LoginInput!) { login(input: $input) { ${MEMBER_FIELDS} accessToken } }`,
	myProfile: `query { getMyProfile { ${MEMBER_FIELDS} } }`,
	updateMember: `mutation ($input: MemberUpdate!) { updateMember(input: $input) { ${MEMBER_FIELDS} accessToken } }`,
	getMember: `query ($id: String!) { getMember(memberId: $id) { ${MEMBER_FIELDS} meLiked { myFavorite } meFollowed { myFollowing } } }`,
	companies: `query ($input: CompaniesInquiry!) { getCompanies(input: $input) { list { ${MEMBER_FIELDS} } metaCounter { total } } }`,
	developers: `query ($input: DevelopersInquiry!) { getDevelopers(input: $input) { list { ${MEMBER_FIELDS} } metaCounter { total } } }`,
	subscribe: `mutation ($id: String!) { subscribe(memberId: $id) { _id } }`,
	unsubscribe: `mutation ($id: String!) { unsubscribe(memberId: $id) { _id } }`,

	jobs: `query ($input: JobsInquiry!) { getJobs(input: $input) { list { ${JOB_FIELDS} ${COMPANY_MINI} meLiked { myFavorite } meApplied } metaCounter { total } } }`,
	job: `query ($id: String!) { getJob(jobId: $id) { ${JOB_FIELDS} meApplied meLiked { myFavorite } memberData { ${MEMBER_FIELDS} } } }`,
	createJob: `mutation ($input: JobInput!) { createJob(input: $input) { _id } }`,
	updateJob: `mutation ($input: JobUpdate!) { updateJob(input: $input) { _id jobStatus } }`,
	likeJob: `mutation ($id: String!) { likeTargetJob(jobId: $id) { _id jobLikes meLiked { myFavorite } } }`,
	savedJobs: `query ($input: OrdinaryInquiry!) { getSavedJobs(input: $input) { list { ${JOB_FIELDS} ${COMPANY_MINI} meLiked { myFavorite } } metaCounter { total } } }`,
	visitedJobs: `query ($input: OrdinaryInquiry!) { getVisitedJobs(input: $input) { list { ${JOB_FIELDS} ${COMPANY_MINI} meLiked { myFavorite } } metaCounter { total } } }`,
	companyJobs: `query ($input: CompanyJobsInquiry!) { getCompanyJobs(input: $input) { list { ${JOB_FIELDS} } metaCounter { total } } }`,

	apply: `mutation ($input: ApplicationInput!) { applyToJob(input: $input) { _id applicationStatus } }`,
	jobMatch: `query ($id: String!) { getJobMatch(jobId: $id) { applicants applied rank candidates score averageScore chance chanceLevel skillScore experienceScore koreanScore visaOk skills { skill mine rivalsWithSkill } rivals { score skillScore skillsKnown } } }`,
	jobApplicantStats: `query ($id: String!) { getJobApplicantStats(jobId: $id) { applicants averageScore averageSkillScore withAllSkills skills { skill count percent } } }`,
	myApplications: `query ($input: MyApplicationsInquiry!) { getMyApplications(input: $input) { list { _id applicationStatus coverLetter createdAt updatedAt jobId jobData { _id jobTitle jobLocation jobWorkMode jobSalaryMin jobSalaryMax jobStatus } companyData { _id memberNick companyName memberImage } } metaCounter { total } } }`,
	withdraw: `mutation ($id: String!) { withdrawApplication(applicationId: $id) { _id applicationStatus } }`,
	companyApplications: `query ($input: CompanyApplicationsInquiry!) { getCompanyApplications(input: $input) { list { _id applicationStatus coverLetter resumeUrl companyNote createdAt jobId jobData { _id jobTitle } match { score skillScore experienceScore koreanScore visaOk matchedSkills missingSkills } memberData { _id memberNick memberFullName memberImage memberTitle memberSkills memberSkillLevels { skill level } memberExperience memberKoreanLevel memberNeedsVisa memberGithub memberPortfolio memberEmail memberPhone } } metaCounter { total } } }`,
	updateApplicationStatus: `mutation ($input: ApplicationStatusUpdate!) { updateApplicationStatus(input: $input) { _id applicationStatus companyNote } }`,
	applicationStats: `query ($jobId: String) { getApplicationStats(jobId: $jobId) { applicationStatus count } }`,

	articles: `query ($input: BoardArticlesInquiry!) { getBoardArticles(input: $input) { list { _id articleCategory articleTitle articleContent articleViews articleLikes articleComments memberId createdAt memberData { _id memberNick memberImage memberTitle companyName memberType } meLiked { myFavorite } } metaCounter { total } } }`,
	article: `query ($id: String!) { getBoardArticle(articleId: $id) { _id articleCategory articleTitle articleContent articleViews articleLikes articleComments memberId createdAt memberData { _id memberNick memberImage memberTitle companyName memberType } meLiked { myFavorite } } }`,
	createArticle: `mutation ($input: BoardArticleInput!) { createBoardArticle(input: $input) { _id } }`,
	updateArticle: `mutation ($input: BoardArticleUpdate!) { updateBoardArticle(input: $input) { _id articleStatus } }`,
	likeArticle: `mutation ($id: String!) { likeTargetBoardArticle(articleId: $id) { _id articleLikes meLiked { myFavorite } } }`,

	comments: `query ($input: CommentsInquiry!) { getComments(input: $input) { list { _id commentContent memberId createdAt memberData { _id memberNick memberImage memberTitle companyName } } metaCounter { total } } }`,
	createComment: `mutation ($input: CommentInput!) { createComment(input: $input) { _id } }`,
	deleteComment: `mutation ($input: CommentUpdate!) { updateComment(input: $input) { _id } }`,

	notifications: `query ($input: NotificationsInquiry!) { getNotifications(input: $input) { unreadCount list { _id notificationType notificationStatus notificationTitle notificationDesc jobId articleId applicationId createdAt authorData { _id memberNick memberImage companyName } } metaCounter { total } } }`,
	unreadCount: `query { getNotifications(input: { page: 1, limit: 1, search: { notificationStatus: WAIT } }) { unreadCount } }`,
	markRead: `mutation ($id: String!) { markNotificationRead(notificationId: $id) { _id } }`,
	markAllRead: `mutation { markAllNotificationsRead }`,

	notices: `query ($input: NoticesInquiry!) { getNotices(input: $input) { list { _id noticeCategory noticeTitle noticeContent createdAt } metaCounter { total } } }`,

	// admin only
	allMembers: `query ($input: MembersInquiry!) { getAllMembersByAdmin(input: $input) { list { ${MEMBER_FIELDS} } metaCounter { total } } }`,
	updateMemberByAdmin: `mutation ($input: MemberUpdateByAdmin!) { updateMemberByAdmin(input: $input) { ${MEMBER_FIELDS} } }`,
	allJobs: `query ($input: AllJobsInquiry!) { getAllJobsByAdmin(input: $input) { list { ${JOB_FIELDS} ${COMPANY_MINI} } metaCounter { total } } }`,
	updateJobByAdmin: `mutation ($input: JobUpdate!) { updateJobByAdmin(input: $input) { _id jobStatus } }`,
	removeJobByAdmin: `mutation ($id: String!) { removeJobByAdmin(jobId: $id) { _id } }`,
	allArticles: `query ($input: AllBoardArticlesInquiry!) { getAllBoardArticlesByAdmin(input: $input) { list { _id articleStatus articleCategory articleTitle articleContent articleViews articleLikes articleComments memberId createdAt memberData { _id memberNick memberImage companyName memberType } } metaCounter { total } } }`,
	updateArticleByAdmin: `mutation ($input: BoardArticleUpdate!) { updateBoardArticleByAdmin(input: $input) { _id articleStatus } }`,
	removeArticleByAdmin: `mutation ($id: String!) { removeBoardArticleByAdmin(articleId: $id) { _id } }`,
	removeCommentByAdmin: `mutation ($id: String!) { removeCommentByAdmin(commentId: $id) { _id } }`,
	allNotices: `query ($input: NoticesInquiry!) { getAllNoticesByAdmin(input: $input) { list { _id noticeCategory noticeStatus noticeTitle noticeContent createdAt } metaCounter { total } } }`,
	createNotice: `mutation ($input: NoticeInput!) { createNotice(input: $input) { _id } }`,
	updateNotice: `mutation ($input: NoticeUpdate!) { updateNotice(input: $input) { _id } }`,
	removeNotice: `mutation ($id: String!) { removeNotice(noticeId: $id) { _id } }`,
	runBatch: `mutation { runBatchByAdmin { closedJobs rankedJobs rankedMembers } }`,
};
