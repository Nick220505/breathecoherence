import type { Messages } from 'next-intl';

export const SERVER_ONLY_NAMESPACES = [
  'AccountExistsEmail',
  'AccountPage',
  'ActivityLoading',
  'ActivityPage',
  'AppointmentEmail',
  'AppointmentsCard',
  'AppointmentsContent',
  'AppointmentsLoading',
  'CTASection',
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
  'FeaturesSection',
  'Footer',
  'ForgotPasswordPage',
  'GlobalNotFound',
  'HeroSection',
  'LocaleLayout',
  'LoginLoading',
  'LoginPage',
  'MonthlyTotalsTable',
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
  'ProductDetails',
  'ProductLoading',
  'ProductNotFound',
  'ProductStockChart',
  'ProductsCard',
  'ProductsLoading',
  'ProductsPage',
  'RecentActivityChart',
  'RegisterLoading',
  'RegisterPage',
  'ReportsPage',
  'ResetPasswordPage',
  'SalesOverviewChart',
  'StoreHeader',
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
  'OrderDetailsDialog',
  'OrderReturnNotes',
  'OrderStatusPieChart',
  'OrderTable',
  'ProductFormDialog',
  'ProductFormFields',
  'ProductImageField',
  'ProductStatusDialog',
  'ProductStockBarChart',
  'ProductTable',
  'ReactivateUserDialog',
  'RefundList',
  'ReportPeriodForm',
  'RevenueChart',
  'SalesHistoryTable',
  'SalesOverviewBarChart',
  'ServiceDemandChart',
  'SidebarHeader',
  'SidebarNav',
  'SuspendUserDialog',
  'TablePagination',
  'UpdateOrderStatusDialog',
  'UserFormFields',
  'UserTable',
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
