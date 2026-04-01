export const WORLD_CURRENCIES = [
    { code: "ARS", name: "Argentine Peso", country: "Argentina", countryCode: "ar", symbol: "$" },
    { code: "USD", name: "US Dollar", country: "United States", countryCode: "us", symbol: "$" },
    { code: "PEN", name: "Peruvian Sol", country: "Peru", countryCode: "pe", symbol: "S/" },
    { code: "EUR", name: "Euro", country: "European Union", countryCode: "eu", symbol: "€" },
    { code: "ILS", name: "Israeli New Shekel", country: "Israel", countryCode: "il", symbol: "₪" },
    { code: "PLN", name: "Polish Złoty", country: "Poland", countryCode: "pl", symbol: "zł" },
    { code: "BRL", name: "Brazilian Real", country: "Brazil", countryCode: "br", symbol: "R$" },
    { code: "CLP", name: "Chilean Peso", country: "Chile", countryCode: "cl", symbol: "$" },
    { code: "COP", name: "Colombian Peso", country: "Colombia", countryCode: "co", symbol: "$" },
    { code: "MXN", name: "Mexican Peso", country: "Mexico", countryCode: "mx", symbol: "$" },
    { code: "UYU", name: "Uruguayan Peso", country: "Uruguay", countryCode: "uy", symbol: "$U" },
    { code: "BOB", name: "Bolivian Boliviano", country: "Bolivia", countryCode: "bo", symbol: "Bs" },
    { code: "PYG", name: "Paraguayan Guaraní", country: "Paraguay", countryCode: "py", symbol: "₲" },
    { code: "CAD", name: "Canadian Dollar", country: "Canada", countryCode: "ca", symbol: "$" },
    { code: "GBP", name: "British Pound", country: "United Kingdom", countryCode: "gb", symbol: "£" },
    { code: "AUD", name: "Australian Dollar", country: "Australia", countryCode: "au", symbol: "$" },
    { code: "JPY", name: "Japanese Yen", country: "Japan", countryCode: "jp", symbol: "¥" },
    { code: "CNY", name: "Chinese Yuan", country: "China", countryCode: "cn", symbol: "¥" },
    { code: "INR", name: "Indian Rupee", country: "India", countryCode: "in", symbol: "₹" },
    { code: "CHF", name: "Swiss Franc", country: "Switzerland", countryCode: "ch", symbol: "CHF" },
    { code: "NZD", name: "New Zealand Dollar", country: "New Zealand", countryCode: "nz", symbol: "$" },
    { code: "ZAR", name: "South African Rand", country: "South Africa", countryCode: "za", symbol: "R" },
    { code: "RUB", name: "Russian Ruble", country: "Russia", countryCode: "ru", symbol: "₽" },
    { code: "KRW", name: "South Korean Won", country: "South Korea", countryCode: "kr", symbol: "₩" },
    { code: "TRY", name: "Turkish Lira", country: "Turkey", countryCode: "tr", symbol: "₺" },
    { code: "SEK", name: "Swedish Krona", country: "Sweden", countryCode: "se", symbol: "kr" },
    { code: "NOK", name: "Norwegian Krone", country: "Norway", countryCode: "no", symbol: "kr" },
    { code: "DKK", name: "Danish Krone", country: "Denmark", countryCode: "dk", symbol: "kr" },
    { code: "TWD", name: "New Taiwan Dollar", country: "Taiwan", countryCode: "tw", symbol: "NT$" },
    { code: "HKD", name: "Hong Kong Dollar", country: "Hong Kong", countryCode: "hk", symbol: "$" },
    { code: "THB", name: "Thai Baht", country: "Thailand", countryCode: "th", symbol: "฿" },
    { code: "VND", name: "Vietnamese Đồng", country: "Vietnam", countryCode: "vn", symbol: "₫" },
    { code: "SGD", name: "Singapore Dollar", country: "Singapore", countryCode: "sg", symbol: "$" },
    { code: "MYR", name: "Malaysian Ringgit", country: "Malaysia", countryCode: "my", symbol: "RM" },
    { code: "IDR", name: "Indonesian Rupiah", country: "Indonesia", countryCode: "id", symbol: "Rp" },
    { code: "PHP", name: "Philippine Peso", country: "Philippines", countryCode: "ph", symbol: "₱" },
    { code: "CRC", name: "Costa Rican Colón", country: "Costa Rica", countryCode: "cr", symbol: "₡" },
    { code: "DOP", name: "Dominican Peso", country: "Dominican Republic", countryCode: "do", symbol: "RD$" },
    { code: "GTQ", name: "Guatemalan Quetzal", country: "Guatemala", countryCode: "gt", symbol: "Q" },
    { code: "HNL", name: "Honduran Lempira", country: "Honduras", countryCode: "hn", symbol: "L" },
    { code: "NIO", name: "Nicaraguan Córdoba", country: "Nicaragua", countryCode: "ni", symbol: "C$" },
    { code: "PAB", name: "Panamanian Balboa", country: "Panama", countryCode: "pa", symbol: "B/." },
    { code: "VES", name: "Venezuelan Bolívar", country: "Venezuela", countryCode: "ve", symbol: "Bs." },
    { code: "UAH", name: "Ukrainian Hryvnia", country: "Ukraine", countryCode: "ua", symbol: "₴" },
];

export const getCurrencySymbol = (code) => {
    if (!code) return '$';
    const c = WORLD_CURRENCIES.find(curr => curr.code === code.toUpperCase());
    return c && c.symbol ? c.symbol : '$';
};

export const formatCurrencyWithSymbol = (amountStr, code, isNegative = false) => {
    const symbol = getCurrencySymbol(code);
    const space = symbol === '$' ? '' : ' ';
    const prefix = isNegative ? '-' : '';
    return `${prefix}${symbol}${space}${amountStr}`;
};