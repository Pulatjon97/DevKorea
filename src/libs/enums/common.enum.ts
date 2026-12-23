import { registerEnumType } from '@nestjs/graphql';

export enum Message {
	SOMETHING_WENT_WRONG = 'Something went wrong!',
	NO_DATA_FOUND = 'No data found!',
	CREATE_FAILED = 'Create failed!',
	UPDATE_FAILED = 'Update failed!',
	REMOVE_FAILED = 'Remove failed!',
	UPLOAD_FAILED = 'Upload failed!',
	BAD_REQUEST = 'Bad request!',

	USED_MEMBER_NICK_OR_PHONE = 'This nick or phone number is already in use!',
	NO_MEMBER_NICK = 'No member with that nick!',
	BLOCKED_USER = 'Your account has been blocked!',
	FREEZE_PERIOD_REQUIRED = 'Choose how long to freeze this account!',
	WRONG_PASSWORD = 'Wrong password, try again!',
	NOT_AUTHENTICATED = 'You are not authenticated, please login first!',
	TOKEN_NOT_EXIST = 'Bearer token is not provided!',
	ONLY_SPECIFIC_ROLES_ALLOWED = 'Allowed only for members with specific roles!',
	NOT_ALLOWED_REQUEST = 'Not allowed request!',
	PROVIDE_ALLOWED_FORMAT = 'Please provide jpg, jpeg, png or webp images!',
	SELF_SUBSCRIPTION_DENIED = 'You cannot follow yourself!',
	SELF_APPLICATION_DENIED = 'You cannot apply to your own job!',
	ALREADY_APPLIED = 'You have already applied to this job!',
	JOB_NOT_OPEN = 'This job is not accepting applications!',
	STATUS_CHANGE_NOT_ALLOWED = 'This status change is not allowed!',
	INVALID_SALARY_RANGE = 'Minimum salary cannot be higher than maximum salary!',
	INVALID_ID = 'Invalid id format!',
}

export enum Direction {
	ASC = 1,
	DESC = -1,
}
registerEnumType(Direction, { name: 'Direction' });
