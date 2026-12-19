import { createContext, useContext } from "react";
import { useNavigate } from "react-router-dom";

export interface ChartAsset {
  symbol: string;
  yahooSymbol: string;
  name: string;
  exchange: string;
  type: string;
  price?: number;
  change?: number;
  changePercent?: number;
}

interface ChartContextType {
  /**
   * Navigates to the full AssetDetails page for any asset.
   */
  openAsset: (asset: ChartAsset) => void;
}

const ChartContext =
  createContext<ChartContextType>(
    {} as ChartContextType
  );

export function ChartProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const navigate = useNavigate();

  const openAsset = (asset: ChartAsset) => {
    const symbol = asset.yahooSymbol || asset.symbol;
    navigate(`/asset/${encodeURIComponent(symbol)}`, {
      state: {
        name: asset.name,
        price: asset.price,
        change: asset.change,
        changePercent: asset.changePercent,
        exchange: asset.exchange,
      },
    });
  };

  return (
    <ChartContext.Provider
      value={{
        openAsset,
      }}
    >
      {children}
    </ChartContext.Provider>
  );
}

export const useChart = () =>
  useContext(ChartContext);