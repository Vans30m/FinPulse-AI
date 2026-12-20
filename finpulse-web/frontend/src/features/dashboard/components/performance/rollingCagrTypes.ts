export type CagrTimeframe = "1Y" | "3Y" | "5Y" | "10Y" | "MAX";

export interface RollingCagrPoint {
  period: string;
  portfolio: number;
  nifty50: number;
  sp500: number;
  nasdaq: number;
  gold: number;
  bitcoin: number;
}
