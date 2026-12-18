export function StockLogo({
  symbol,
  className = "h-8 w-8",
}: {
  symbol: string;
  name?: string;
  className?: string;
  imgSizeClass?: string;
}) {
  const getLetterAvatarColor = (sym: string) => {
    const colors = [
      "from-blue-500 to-indigo-600",
      "from-emerald-400 to-teal-600",
      "from-purple-500 to-indigo-700",
      "from-rose-400 to-pink-600",
      "from-amber-400 to-orange-600",
    ];
    const index = sym.charCodeAt(0) % colors.length;
    return colors[index];
  };

  return (
    <div className={`${className} flex-shrink-0 flex items-center justify-center rounded-xl bg-gradient-to-br ${getLetterAvatarColor(symbol)} text-white text-xs font-black uppercase shadow-sm select-none`}>
      {symbol.slice(0, 2).replace("^", "")}
    </div>
  );
}
