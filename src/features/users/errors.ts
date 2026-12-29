export class UserHasOrdersError extends Error {
  constructor() {
    super('Cannot delete user with existing orders');
    this.name = 'UserHasOrdersError';
  }
}

export class UserHasUpcomingAppointmentsError extends Error {
  constructor() {
    super('This user has upcoming appointments');
    this.name = 'UserHasUpcomingAppointmentsError';
  }
}

export class UserHasAppointmentHistoryError extends Error {
  constructor() {
    super('Cannot delete user with past appointments');
    this.name = 'UserHasAppointmentHistoryError';
  }
}

export class UserHasReviewedReturnsError extends Error {
  constructor() {
    super('Cannot delete user who reviewed return requests');
    this.name = 'UserHasReviewedReturnsError';
  }
}

export class UserHasOpenOrdersError extends Error {
  constructor() {
    super('This user has orders in progress');
    this.name = 'UserHasOpenOrdersError';
  }
}

export class StaffAccountDeletionError extends Error {
  constructor() {
    super('Members of the staff cannot delete their own account');
    this.name = 'StaffAccountDeletionError';
  }
}

export class AdminRoleRequiredError extends Error {
  constructor() {
    super('Only administrators can manage accounts');
    this.name = 'AdminRoleRequiredError';
  }
}

export class OwnAdminRoleError extends Error {
  constructor() {
    super('Administrators cannot remove their own role');
    this.name = 'OwnAdminRoleError';
  }
}
