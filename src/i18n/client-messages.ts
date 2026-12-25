import type { Messages } from 'next-intl';

export const SERVER_ONLY_NAMESPACES = [
  'AccountExistsEmail',
  'AccountPage',
  'ActivityLoading',
  'ActivityPage',
  'AppointmentEmail',
  'AppointmentsCard',
  'CategoriesCard',
  'CategoriesLoading',
  'CategoriesPage',
  'CheckoutPage',
  'CheckoutSuccessPage',
  'CustomBlendLoading',
  'CustomBlendPage',
  'DashboardLayout',
  'DashboardPage',
  'EmailLayout',
  'ForgotPasswordPage',
  'GlobalNotFound',
  'LocaleLayout',
  'LoginPage',
  'NavigationItems',
  'OrderConfirmationEmail',
  'OrderDetailLoading',
  'OrderDetailPage',
  'OrderHistoryLoading',
  'OrderHistoryPage',
  'OrderStatusChart',
  'OrdersCard',
  'OrdersLoading',
  'OrdersPage',
  'ProductStockChart',
  'ProductsCard',
  'ProductsLoading',
  'ProductsPage',
  'RecentActivityChart',
  'RegisterPage',
  'ReportsPage',
  'ResetPasswordPage',
  'SalesOverviewChart',
  'StorePage',
  'TherapeuticAppointmentsPage',
  'UsersCard',
  'UsersLoading',
  'UsersPage',
  'VerificationEmail',
  'VerificationLoading',
  'VerifyPage',
];

export const DASHBOARD_NAMESPACES = [
  'ActivityTable',
  'CategoriesError',
  'CategoryFormDialog',
  'CategoryTable',
  'CreateCategoryButton',
  'CreateProductButton',
  'CreateUserButton',
  'CreateUserDialog',
  'DashboardError',
  'DeleteCategoryDialog',
  'DeleteProductDialog',
  'DeleteUserDialog',
  'EditUserDialog',
  'MonthlyTotalsTable',
  'OrderDetailsDialog',
  'OrderReturnNotes',
  'OrderStatusPieChart',
  'OrderStatusTooltip',
  'OrderTable',
  'OrdersError',
  'ProductFormDialog',
  'ProductFormFields',
  'ProductImageField',
  'ProductStatusDialog',
  'ProductStockBarChart',
  'ProductStockTooltip',
  'ProductTable',
  'ProductsError',
  'RefundList',
  'ReportPeriodForm',
  'RevenueChart',
  'SalesHistoryTable',
  'SalesOverviewBarChart',
  'SalesOverviewTooltip',
  'ServiceDemandChart',
  'ServiceDemandTooltip',
  'SidebarHeader',
  'SidebarNav',
  'TablePagination',
  'UpdateOrderStatusDialog',
  'UserFormFields',
  'UserTable',
  'UsersError',
];

const filterNamespaces = (
  messages: Messages,
  isIncluded: (namespace: string) => boolean,
): Messages =>
  Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => isIncluded(namespace)),
  );

export function getSharedMessages(messages: Messages): Messages {
  const excludedNamespaces = new Set([
    ...SERVER_ONLY_NAMESPACES,
    ...DASHBOARD_NAMESPACES,
  ]);
  return filterNamespaces(
    messages,
    (namespace) => !excludedNamespaces.has(namespace),
  );
}

export function getDashboardMessages(messages: Messages): Messages {
  const dashboardNamespaces = new Set(DASHBOARD_NAMESPACES);
  return filterNamespaces(messages, (namespace) =>
    dashboardNamespaces.has(namespace),
  );
}
