export interface ICloudCalendar {
  id: string;
  name: string;
  color: string;
  url: string;
}

export interface CalendarEvent {
  uid: string;
  href: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  allDay: boolean;
  location?: string;
  memo?: string;
  calendarUrl?: string;
  calendarColor?: string;
  calendarName?: string;
}

export interface CreateCalendarEventPayload {
  calendarUrl: string;
  title: string;
  date: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  location?: string;
  memo?: string;
}

export interface UpdateCalendarEventPayload {
  eventUrl: string;
  uid: string;
  calendarUrl?: string;
  sourceCalendarUrl?: string;
  title: string;
  date: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  location?: string;
  memo?: string;
}
