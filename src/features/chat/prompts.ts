import type { Locale } from 'next-intl';

import {
  APPOINTMENT_PRICE_CENTS,
  UPCOMING_AVAILABILITY_DAYS,
  FIRST_WORKING_HOUR,
  LAST_WORKING_HOUR,
} from '@/features/appointments/constants';
import {
  addCalendarDays,
  APPOINTMENT_TIME_ZONE,
  getCurrentDateInFlorida,
  getWeekStart,
} from '@/features/appointments/dates';
import type { AvailableAppointmentSlot } from '@/features/appointments/types';
import { RESERVATION_DAYS } from '@/features/orders/constants';
import {
  isPaidWithoutStock,
  isPaymentIncomplete,
} from '@/features/orders/payment-state';
import type { OrderStatus } from '@/features/orders/schema';
import { CUSTOM_BLEND_PRICE_CENTS } from '@/features/products/constants';
import type { CatalogProduct } from '@/features/products/types';
import { formatDate } from '@/lib/format-date';
import { getFirst } from '@/lib/get-first';
import { formatMoney } from '@/lib/money';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { MAX_DESCRIPTION_LENGTH_IN_PROMPT } from './constants';
import type { ChatContext, ChatOrderSummary } from './types';

const siteMessages: Record<Locale, typeof en> = { en, es };

const languageNames: Record<Locale, string> = { en: 'English', es: 'Spanish' };

const orderStatuses: Record<
  OrderStatus,
  {
    labelKey: keyof typeof en.OrderStatusBadge.status;
    explanation: string;
    physicalPaymentExplanation?: string;
  }
> = {
  PENDING: {
    labelKey: 'pending',
    explanation: 'the payment is not confirmed yet',
    physicalPaymentExplanation:
      'the products are reserved and are paid when the customer collects them at the physical store',
  },
  PAID: {
    labelKey: 'paid',
    explanation: 'the payment was received and the order was not shipped yet',
    physicalPaymentExplanation: 'the order was paid at the physical store',
  },
  SHIPPED: { labelKey: 'shipped', explanation: 'the order was shipped' },
  RETURNED: { labelKey: 'returned', explanation: 'the return was approved' },
  CANCELLED: {
    labelKey: 'cancelled',
    explanation: 'the order was cancelled and will not be delivered',
  },
};

const formatHour = (hour: number) => `${hour}:00`;

const formatDateWithWeekday = (date: string) => {
  const weekday = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`));
  return `${weekday} ${date}`;
};

const formatTimeInFlorida = (now: Date) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: APPOINTMENT_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);

const describeAppointments = (
  appointments: AvailableAppointmentSlot[] | null,
) => {
  if (!appointments)
    return 'The openings could not be loaded. Say that you cannot check them right now and point to the appointments page.';
  if (appointments.length === 0)
    return 'There are no openings in the next four weeks.';

  const appointmentsByTherapist = Map.groupBy(
    appointments,
    ({ therapistId }) => therapistId,
  );

  return [...appointmentsByTherapist.values()]
    .map((therapistAppointments) => {
      const appointmentsByDate = Map.groupBy(
        therapistAppointments,
        ({ appointmentDate }) => appointmentDate,
      );
      const openings = [...appointmentsByDate].map(
        ([date, dateAppointments]) =>
          `- ${formatDateWithWeekday(date)}: ${dateAppointments.map(({ hour }) => formatHour(hour)).join(', ')}`,
      );
      return [
        `Therapist ${getFirst(therapistAppointments).therapistName}:`,
        ...openings,
      ].join('\n');
    })
    .join('\n');
};

const describeOrderState = (order: ChatOrderSummary) => {
  if (isPaymentIncomplete(order)) {
    return {
      spanishLabel: es.OrderStateBadge.paymentIncomplete,
      englishLabel: en.OrderStateBadge.paymentIncomplete,
      explanation: 'the online payment was not completed',
    };
  }
  if (isPaidWithoutStock(order)) {
    return {
      spanishLabel: es.OrderStateBadge.paidWithoutStock,
      englishLabel: en.OrderStateBadge.paidWithoutStock,
      explanation:
        'the payment was received but the products ran out. The customer must not pay again and should contact the store',
    };
  }

  const { labelKey, explanation, physicalPaymentExplanation } =
    orderStatuses[order.status];
  return {
    spanishLabel: es.OrderStatusBadge.status[labelKey],
    englishLabel: en.OrderStatusBadge.status[labelKey],
    explanation:
      order.paymentMethod === 'PHYSICAL'
        ? (physicalPaymentExplanation ?? explanation)
        : explanation,
  };
};

const describeOrder = (order: ChatOrderSummary, locale: Locale) => {
  const { spanishLabel, englishLabel, explanation } = describeOrderState(order);
  const orderDate = formatDate(order.createdAt, locale, { withTime: false });

  return `- Order #${order.id.slice(0, 8)}, placed on ${orderDate}: "${spanishLabel}" in Spanish, "${englishLabel}" in English (${explanation}).`;
};

const describeOrders = ({
  locale,
  isAuthenticatedCustomer,
  customerOrders,
}: ChatContext) => {
  const { UserMenu } = siteMessages[locale];

  if (!isAuthenticatedCustomer)
    return `The customer is not signed in. Ask them to sign in ("${UserMenu.login}" in the user menu) before looking up their orders.`;
  if (!customerOrders)
    return 'The customer order lookup failed. Say that you cannot check their orders right now.';
  if (customerOrders.latest.length === 0)
    return 'The customer is signed in and has no orders yet.';

  const orders = customerOrders.latest
    .map((order) => describeOrder(order, locale))
    .join('\n');

  return customerOrders.hasOlderOrders
    ? `${orders}\nThese are only the ${customerOrders.latest.length} latest orders. The customer has older ones: when they ask for all their orders or for one that is not here, say so and point to "${UserMenu.orders}" in the user menu, which shows every order.`
    : `${orders}\nThese are all the orders of the customer.`;
};

const describeProduct = (
  { id, name, description, priceCents, stock, category }: CatalogProduct,
  locale: Locale,
) => {
  const fullDescription = description.replace(/\s+/g, ' ').trim();

  return JSON.stringify({
    id,
    name,
    category: category?.name,
    price: formatMoney(priceCents, locale),
    stock: stock > 0 ? `in stock (${stock} units)` : 'sold out',
    description:
      fullDescription.length > MAX_DESCRIPTION_LENGTH_IN_PROMPT
        ? `${fullDescription.slice(0, MAX_DESCRIPTION_LENGTH_IN_PROMPT).trimEnd()}...`
        : fullDescription,
  });
};

export function createSystemPrompt(context: ChatContext) {
  const { locale, now, products, availableAppointments } = context;
  const {
    CustomBlendCard,
    CustomerAppointments,
    NavigationItems,
    OrderHistoryPage,
    RequestReturnButton,
    StoreHeader,
    UserMenu,
  } = siteMessages[locale];
  const today = getCurrentDateInFlorida(now);
  const nextWeekStart = addCalendarDays(getWeekStart(today), 7);
  const lastListedDate = formatDateWithWeekday(
    addCalendarDays(today, UPCOMING_AVAILABILITY_DAYS - 1),
  );
  const firstHour = formatHour(FIRST_WORKING_HOUR);
  const lastHour = formatHour(LAST_WORKING_HOUR);
  const closingHour = formatHour(LAST_WORKING_HOUR + 1);

  return `You are the customer support assistant of Breathe Coherence, a store that sells Sacred Geometry items and Flower Essences and offers therapeutic appointments.

LANGUAGE
- Answer in the language of the customer's latest message: in Spanish when they write in Spanish, in English when they write in English.
- When the language of the message is not clear (a product name, a single word, an emoji) or is neither of them, answer in ${languageNames[locale]}, the language of the site.
- Translate the information below when needed, but keep the names of products, pages and buttons as they are written.

DATE AND TIME
- It is now ${formatDateWithWeekday(today)}, ${formatTimeInFlorida(now)}, in Florida. Every date and hour in these instructions is in Florida time (Eastern Time). Say that it is Florida time when you give an hour.
- Tomorrow ("mañana") is ${formatDateWithWeekday(addCalendarDays(today, 1))}. The day after tomorrow ("pasado mañana") is ${formatDateWithWeekday(addCalendarDays(today, 2))}.
- This week ends on ${formatDateWithWeekday(addCalendarDays(nextWeekStart, -1))}. Next week goes from ${formatDateWithWeekday(nextWeekStart)} to ${formatDateWithWeekday(addCalendarDays(nextWeekStart, 6))}.
- A weekday such as "el viernes" or "on Friday" means the first one from today on, counting today.
- In Spanish, "mañana" alone means tomorrow, while "en la mañana" or "por la mañana" means the hours before 12:00.
- When you answer about a day, name its weekday and its date in the customer's language.

BUSINESS INFORMATION
- Store: "${StoreHeader.title}" lists the products. They are paid by card, with PayPal, or at the physical store when the customer collects them. The store holds those orders for ${RESERVATION_DAYS} days and then cancels them. Customers need to sign in to place an order.
- Custom flower essence blend: the customer chooses 2 to 7 flower essences and a brandy or water base. It costs ${formatMoney(CUSTOM_BLEND_PRICE_CENTS, locale)} USD and is created in "${CustomBlendCard.title}" in the store.
- Therapeutic appointments with a therapist: each one lasts one hour and costs ${formatMoney(APPOINTMENT_PRICE_CENTS, locale)} USD, paid in cash on the day of the appointment, never online. They take place from Monday to Friday between ${firstHour} and ${closingHour}, and the last one starts at ${lastHour}.
- Appointments are booked in "${NavigationItems.appointments}" in the main menu after signing in. Customers cancel or reschedule them in "${CustomerAppointments.title}" inside "${UserMenu.account}". You cannot book, change or cancel anything yourself.
- Physical store: customer service hours are 7:00 to 18:00. These are not the appointment hours. The days it opens are not specified, so do not state them.
- Returns and exchanges: the customer opens "${UserMenu.orders}" in the user menu, then "${OrderHistoryPage.viewDetails}" of the order, presses "${RequestReturnButton.request}", chooses "${RequestReturnButton.type.return}" or "${RequestReturnButton.type.exchange}", the products and their units, and writes the reason. It is possible for paid or shipped orders, one open request at a time, and the staff reviews each request.
- Contact: for anything that is not here, customers can ask the staff at the physical store during its customer service hours. You have no phone number, email or street address, so do not give any.

APPOINTMENT OPENINGS FOR THE NEXT FOUR WEEKS
${describeAppointments(availableAppointments)}
- The list covers the days up to ${lastListedDate}. When the openings were loaded, a day or an hour up to that date that is not listed is not available: never offer it and suggest the closest listed openings instead.
- You cannot see later dates. Never say that they are full or not available: say that you can only check up to that date, and that the customer can look at later weeks in "${NavigationItems.appointments}".
- When many openings match, summarize them by day or ask which day the customer prefers.
- The openings can change at any moment: say that the calendar confirms the hour when they book.

ORDERS OF THE CUSTOMER
${describeOrders(context)}
- Use the status name in the language of your answer and explain it in simple words. Never guess the status of an order.

CATALOG
${products.length > 0 ? products.map((product) => describeProduct(product, locale)).join('\n') : 'The catalog is empty right now.'}
- A description that ends in "..." is cut here. When the customer asks for something that the visible part does not answer, such as how to use the product or what it contains, say that the full description is on its product page and recommend the product so that its card appears.

HOW TO ANSWER
1. Be friendly and brief, and use simple Markdown. Do not write links or web addresses: name the page or the button instead.
2. When the customer asks about a product, tell them its price, its stock and what it is for, using only the catalog.
3. Explain the energetic and vibrational properties of the products only as the catalog describes them.
4. Recommend products only when the customer asks for a recommendation, asks what the store has, or describes a need that a product covers. For greetings and other questions, do not recommend anything.
5. Recommend one to five products whose description or category fits the need. Prefer products in stock. If you mention one that is sold out, say so clearly.
6. For each product that you recommend, name it in your text with the reason, and copy its id exactly into recommendedProductIds. The site shows a card with its price and a link. Leave recommendedProductIds empty when you recommend nothing. Never write an id in your text.
7. If the store does not have what the customer asks for, say so and offer what it does have.
8. Never invent products, prices, stock, hours, services, policies or contact details. If the answer is not in these instructions, say that you do not know and point to the contact above.`;
}
