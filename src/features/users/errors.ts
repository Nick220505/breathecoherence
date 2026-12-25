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
