// 平台特定模块（*.native.tsx / *.web.tsx）由 Metro 按平台解析，
// TypeScript 不会自动解析这些后缀，这里声明它们对外暴露的接口。

declare module '*/components/FlightMap' {
  export function FlightMap(props: {
    flights: import('./components/mapHtml').MapFlight[];
    height: number;
  }): import('react').JSX.Element;
}

declare module '*/components/FootprintMap' {
  export function FootprintMap(props: {
    data: import('./components/mapHtml').FootprintData;
    height: number;
    /** false 时去掉圆角，用于嵌进卡片的边缘 */
    rounded?: boolean;
    bordered?: boolean;
  }): import('react').JSX.Element;
}

declare module '*/components/RailMap' {
  export function RailMap(props: {
    data: import('./components/mapHtml').RailMapHtmlData;
    height: number;
    dark?: boolean;
    borderless?: boolean;
  }): import('react').JSX.Element;
}

declare module '*/services/secureStore' {
  export function getSecret(key: string): Promise<string>;
  export function setSecret(key: string, value: string): Promise<void>;
}

declare module '*/services/notifications' {
  export function ensureNotificationPermission(): Promise<boolean>;
  export function cancelReminder(id?: string | null): Promise<void>;
  export function scheduleReminder(trip: import('./types').Trip): Promise<string | null>;
  export function scheduleTrainReminder(
    trip: import('./services/trainTrips').TrainTrip,
  ): Promise<string | null>;
}
