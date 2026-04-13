import React, { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  TouchableOpacity,Pressable,
  Text,
} from "react-native";
import { PieChart } from "react-native-gifted-charts";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Dropdown } from "react-native-element-dropdown";
import { useAuth } from "@/src/context/AuthContext";
import { COLORS, SPACING, RADIUS } from "@/src/constants/theme";
import { api } from "@/src/services/api";
import { storage } from "@/src/utils/storage";
import { DashboardChartsData } from "@/src/types/dashboard";
import MonthPicker from "@/src/components/dashboard/MonthPicker";
import SalesLineChart from "@/src/components/dashboard/SalesLineChart";
import TopPartiesChart from "@/src/components/dashboard/TopPartiesChart";
import StatusPieChart from "@/src/components/dashboard/StatusPieChart";
import CategorySalesChart from "@/src/components/dashboard/CategorySalesChart";
import StatewiseBarChart from "@/src/components/dashboard/StateWiseBarChart";
import AnimatedCard from "@/src/components/dashboard/AnimatedCard";
import AnimatedNumber from "@/src/components/dashboard/AnimatedNumber";
import { orderService, productService } from "@/src/services/order.service";
import StateWrapper from "@/src/components/common/StateWrapper";

const currentYear = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: currentYear - 2023 }, (_, i) => ({
  label: String(2024 + i),
  value: 2024 + i,
}));
interface DashboardData {
  // General
  total_orders: number;
  total_revenue: string;
  today_orders: number;
  this_month_orders: number;
  status_counts: Record<string, number>;
  user_counts: Record<string, number>;

  
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const { width: screenWidth } = useWindowDimensions();
  const isNarrow = screenWidth < 400;
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<DashboardChartsData | null>(null);
  const [chartLoading, setChartLoading] = useState(true);
  
  const [lineYear, setLineYear] = useState(new Date().getFullYear());
 
  const [donutYear, setDonutYear] = useState(new Date().getFullYear());
  const [donutMonth, setDonutMonth] = useState(0);

 const [selectedParty, setSelectedParty] = useState<string | null>(null);
 const [parties, setParties] = useState<{ label: string; value: string }[]>(
    [],
  );
  
const [showParties, setShowParties] = useState(false);
const [mgrYear, setMgrYear] = useState(new Date().getFullYear());
const [mgrMonth, setMgrMonth] = useState(new Date().getMonth() + 1);
const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
const [category, setCategory] = useState("OIL");
const [audMonth, setaudMonth] = useState(new Date().getMonth() + 1);
const [audYear, setAudYear] = useState(new Date().getFullYear());
const [partyViewMode, setPartyViewMode] = useState<"ALL" | "TOP5">("TOP5");
const [allAssignedParties, setAllAssignedParties] = useState<any[]>([]);

const [roleStats, setRoleStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
const [roleStatsLoading, setRoleStatsLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
const [retryCount, setRetryCount] = useState(0);
const handleRetry = () => setRetryCount((prev) => prev + 1);

  useEffect(() => {
    let isMounted = true;
    const fetchStats = async () => {
      if (user?.role === "admin") return;
      setRoleStatsLoading(true);
      setError(null);
      try {
        const year = user?.role === "manager" ? mgrYear : audYear;
        const month = user?.role === "manager" ? mgrMonth : audMonth;

        const filterOrders = (orders: any[]) => {
          if (!Array.isArray(orders)) return [];
          return orders.filter(o => {
            if (!o.created_at) return false;
            const d = new Date(o.created_at);
            if (month === 0) return d.getFullYear() === year;
            return d.getFullYear() === year && d.getMonth() + 1 === month;
          });
        };

        if (user?.role === "manager") {
          const data = await orderService.getOrderbyuserid();
          if (isMounted && Array.isArray(data)) {
            const filteredData = filterOrders(data);
            let pending = 0, approved = 0, rejected = 0;
            filteredData.forEach((o: any) => {
              const status = String(o.status_name || o.status_display || o.status).toLowerCase();
              if (status.includes("reject") || status.includes("need approval") || status.includes("need_approval")) rejected++;
              else if (status === "approved") approved++;
              else pending++;
            });
            setRoleStats({ total: filteredData.length, pending, approved, rejected });
          }
        } else if (user?.role === "auditor") {
          const [pending, approved, rejected] = await Promise.all([
            productService.getOrders(0, "10"),
            productService.getOrders(0, "3"),
            productService.getOrders(0, "4")
          ]);
          if (isMounted) {
            const pLen = filterOrders(pending).length;
            const aLen = filterOrders(approved).length;
            const rLen = filterOrders(rejected).length;
            setRoleStats({ pending: pLen, approved: aLen, rejected: rLen, total: pLen + aLen + rLen });
          }
        } else if (user?.role === "approver") {
          const [pending, approved, rejected] = await Promise.all([
            productService.getOrders(0, "2"),
            productService.getOrders(0, "6"),
            productService.getOrders(0, "7")
          ]);
          if (isMounted) {
            const pLen = filterOrders(pending).length;
            const aLen = filterOrders(approved).length;
            const rLen = filterOrders(rejected).length;
            setRoleStats({ pending: pLen, approved: aLen, rejected: rLen, total: pLen + aLen + rLen });
          }
        } else if (user?.role === "billing") {
          const [pending3, pending5, approved, rejected] = await Promise.all([
            productService.getOrders(0, "3"),
            productService.getOrders(0, "5"),
            productService.getOrders(0, "6"),
            productService.getOrders(0, "8")
          ]);
          if (isMounted) {
            const pLen = filterOrders(pending3).length + filterOrders(pending5).length;
            const aLen = filterOrders(approved).length;
            const rLen = filterOrders(rejected).length;
            setRoleStats({ pending: pLen, approved: aLen, rejected: rLen, total: pLen + aLen + rLen });
          }
        }
      } catch (error) {
        console.log("Error fetching role stats:", error);
        if (isMounted) setError("Failed to load statistics. Please check your connection.");
      } finally {
        if (isMounted) setRoleStatsLoading(false);
      }
    };

    fetchStats();
    return () => { isMounted = false; };
  }, [user, mgrYear, mgrMonth, audYear, audMonth, retryCount]);

  useEffect(() => {
    if (user?.role === "manager") {
      fetchDashboard(mgrYear, mgrMonth, category);
      if (user?.id) {
        fetchUserParties();
      }
    } else if (
      user?.role === "auditor" ||
      user?.role === "approver" ||
      user?.role === "billing"
    ) {
      fetchDashboard(audYear, audMonth);
    } else {
      fetchDashboard();
    }
  }, [user, mgrYear, mgrMonth, category, audYear, audMonth, retryCount]);

  useEffect(() => {
    fetchChartData(lineYear, donutYear, donutMonth);
  }, [lineYear, donutYear, donutMonth]);

  const fetchUserParties = async () => {
    try {
      const token = await storage.getAccessToken();
      const [userPartiesRes, allPartiesRes] = await Promise.all([
        api.get(`/auth/users/${user?.id}/parties/`, token || undefined),
        api.get('/sap/parties/', token || undefined)
      ]);

      let assignedCodes = new Set<string>();
      if (userPartiesRes?.success && userPartiesRes?.data?.card_codes) {
        assignedCodes = new Set(userPartiesRes.data.card_codes);
      }
      
      const allPartiesList = Array.isArray(allPartiesRes) ? allPartiesRes : (allPartiesRes?.data || []);
      const myParties = allPartiesList.filter((p: any) => assignedCodes.has(p.card_code) && p.category?.toUpperCase() === 'OIL');
      
      setAllAssignedParties(myParties);
    } catch (error) {
      console.log("Error fetching user parties:", error);
    }
  };

  const fetchDashboard = async (y?: number, m?: number, c?: string) => {
    try {
      setLoading(true);
      setError(null);
      const token = await storage.getAccessToken();
      const params = [];
      if (y !== undefined) params.push(`year=${y}`);
      if (m !== undefined) params.push(`month=${m}`);
      if (c) params.push(`category=${c}`);
      
      const query = params.length > 0 ? `?${params.join("&")}` : "";
      const result = await api.get(`/orders/dashboard/${query}`, token || undefined);
      const payload = result?.data ?? result;
      if (payload && !payload.error && payload.total_orders !== undefined) {
        setData(payload);
      }
    } catch (error) {
      console.log("Dashboard fetch error:", error);
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  const fetchChartData = async (ly: number, dy: number, dm: number) => {
    setChartLoading(true);
    try {
      const token = await storage.getAccessToken();
      const result = await api.get(
        `/orders/dashboard/charts/?line_year=${ly}&year=${dy}&month=${dm}`,
        token || undefined,
      );
       console.log("Chart API result:", result);
      if (result && !result.error && result.monthly_sales) {
        setChartData(result);
      }
    } catch (error) {
      console.log("Chart data fetch error:", error);
    } finally {
      setChartLoading(false);
    }
  };

//   
  const stats = data
    ? [
        {
          title: "Revenue",
          value: `₹${Number(data.total_revenue).toLocaleString("en-IN")}`,
          icon: "cash",
          color: "#059669",
        },
        {
          title: "Today",
          value: String(data.today_orders),
          icon: "today",
          color: "#8B5CF6",
        },
        {
          title: "This Month",
          value: String(data.this_month_orders),
          icon: "calendar",
          color: "#0891B2",
        },
        {
          title: "Total Orders",
          value: String(data.total_orders),
          icon: "document-text",
          color: "#2563EB",
        },
      ]
    : [];

  

const uniquePartiesMap = new Map();

allAssignedParties.forEach(party => {
  if (party.card_code) {
    uniquePartiesMap.set(party.card_code, {
      card_code: party.card_code,
      card_name: party.card_name,
      revenue: 0
    });
  }
});

(chartData?.top_parties || []).forEach(party => {
  const key = party.card_code || party.card_name;
  if (uniquePartiesMap.has(key)) {
    uniquePartiesMap.get(key).revenue = Number(party.revenue || 0);
    uniquePartiesMap.get(key).card_name = party.card_name;
  } else {
    uniquePartiesMap.set(key, { ...party, revenue: Number(party.revenue || 0) });
  }
});

const uniqueParties = Array.from(uniquePartiesMap.values());


const sortedParties = [...uniqueParties].sort(
  (a, b) => Number(b.revenue || 0) - Number(a.revenue || 0)
);

const displayedParties = partyViewMode === "TOP5" ? sortedParties.slice(0, 5) : sortedParties;
const CHART_COLORS = ['#2563EB', '#8B5CF6', '#0891B2', '#059669', '#F59E0B', '#DC2626', '#EA580C', '#65A30D', '#0284C7', '#4F46E5'];

const totalRevenue = displayedParties.reduce(
  (sum, p) => sum + Number(p.revenue || 0),
  0
);

// PIE DATA 
let partyPieData = displayedParties.map((party, index) => ({
  value: Number(party.revenue || 0),
  color: CHART_COLORS[index % CHART_COLORS.length],
  text: party.card_name,
  onPress: () => setSelectedIndex(selectedIndex === index ? null : index),
}));

if (totalRevenue === 0 || displayedParties.length === 0) {
  partyPieData = [{
    value: 1,
    color: '#E2E8F0',
    text: 'No Revenue',
    onPress: () => setSelectedIndex(null),
  }];
}

  const renderRoleStats = () => {
    const statsList = [
      { title: user?.role === "manager" ? "Total Orders" : "Total Assigned", value: roleStats.total, icon: "document-text", color: "#2563EB" },
      { title: "Pending", value: roleStats.pending, icon: "time", color: "#F59E0B" },
      { title: "Approved", value: roleStats.approved, icon: "checkmark-circle", color: "#10B981" },
      { title: "Rejected", value: roleStats.rejected, icon: "close-circle", color: "#EF4444" },
    ];

    return (
      <View style={[styles.statsGrid, isNarrow && styles.statsGridWrap, { marginTop: SPACING.md, paddingHorizontal: 0 }]}>
        {statsList.map((stat, index) => (
          <AnimatedCard key={index} style={[styles.statCard, isNarrow && { width: (screenWidth - SPACING.md * 2 - SPACING.sm) / 2 }]}>
            <View style={[styles.statIcon, { backgroundColor: `${stat.color}15` }]}>
              <Ionicons name={stat.icon as any} size={24} color={stat.color} />
            </View>
            <AnimatedNumber value={String(stat.value)} style={styles.statValue} />
            <Text style={styles.statTitle}>{stat.title}</Text>
          </AnimatedCard>
        ))}
      </View>
    );
  };

if (user?.role === "manager") {
  return (
    <StateWrapper loading={loading || roleStatsLoading || chartLoading} error={error} onRetry={handleRetry}>
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.welcomeCard}
      >
        <View style={styles.decorCircle1} />
        <View style={styles.decorCircle2} />
        <Text style={styles.welcomeText}>Welcome back,</Text>
        <Text style={styles.userName}>{user?.name || user?.username}!</Text>
        <Text style={styles.welcomeSubtext}>
          Here's what's happening with your orders today.
        </Text>
      </LinearGradient>

      {/* Analytics Section */}
     <View style={styles.analyticsHeader}>
  <Text style={styles.sectionTitle}>Analytics</Text>

  <Dropdown
    data={[
      { label: "ALL", value: "ALL" },
      { label: "OIL", value: "OIL" },
      { label: "BEVERAGES", value: "BEVERAGES" },
    ]}
    labelField="label"
    valueField="value"
    value={category}
    onChange={(item) => setCategory(item.value)}
    style={styles.categoryDropdown}
    selectedTextStyle={styles.categoryDropdownText}
  />
</View>
      <View style={{ paddingHorizontal: 16, marginBottom: 10 }}>

  <MonthPicker
    year={mgrYear}
    month={mgrMonth}
    onChangeYear={setMgrYear}
    onChangeMonth={setMgrMonth}
  />
  {renderRoleStats()}
</View>

<View style={{ paddingHorizontal: 16, marginTop: 10 }}>
  <View style={styles.lineChartHeader}>
    <Text style={styles.chartSectionLabel}>Monthly Sales</Text>

    <Dropdown
      data={YEAR_OPTIONS}
      labelField="label"
      valueField="value"
      value={lineYear}
      onChange={(item) => setLineYear(item.value)}
      style={styles.yearDropdown}
      selectedTextStyle={styles.yearDropdownText}
    />
  </View>

  {chartData && (
    <SalesLineChart data={chartData.monthly_sales || []} />
  )}
</View>

{/* My Parties Section */}
<View style={styles.section}>
  <View style={styles.partyHeader}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={styles.sectionTitle}>My Parties</Text>
      {/* <View style={styles.badge}>
        <Text style={styles.badgeText}>{topParties.length}</Text>
      </View> */}
      <View style={styles.badge}>
    <Text style={styles.badgeText}>{uniqueParties.length}</Text>
</View>
    </View>

    <View style={styles.toggleRow}>
      <TouchableOpacity
        style={[styles.toggleBtn, partyViewMode === "ALL" && styles.toggleBtnActive]}
        onPress={() => {
          setPartyViewMode("ALL");
          setSelectedIndex(null);
        }}
      >
        <Text style={[styles.toggleText, partyViewMode === "ALL" && styles.toggleTextActive]}>All</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.toggleBtn, partyViewMode === "TOP5" && styles.toggleBtnActive]}
        onPress={() => {
          setPartyViewMode("TOP5");
          setSelectedIndex(null);
        }}
      >
        <Text style={[styles.toggleText, partyViewMode === "TOP5" && styles.toggleTextActive]}>Top 5</Text>
      </TouchableOpacity>
    </View>
  </View>

  <View style={styles.partyChartCard}>
   
    <View style={{ width: 150, alignItems: 'center' }}>
  <PieChart
    data={partyPieData}
    donut
    radius={65}
    innerRadius={48}
   centerLabelComponent={() => {
  const revenue =
    selectedIndex !== null && partyPieData[selectedIndex] && totalRevenue > 0
      ? partyPieData[selectedIndex]?.value
      : totalRevenue;

  const label =
    selectedIndex !== null && partyPieData[selectedIndex] && totalRevenue > 0
      ? partyPieData[selectedIndex]?.text.split(" (")[0]
      : "Total Revenue";

  return (
    <View style={{ alignItems: "center", justifyContent: "center", width: 85 }}>
      <Text style={{ fontSize: 13, fontWeight: "bold", textAlign: "center", color: COLORS.text }} numberOfLines={1} adjustsFontSizeToFit>
        ₹{Number(revenue).toLocaleString("en-IN")}
      </Text>
      <Text style={{ fontSize: 9, color: COLORS.textSecondary, textAlign: "center", marginTop: 2, lineHeight: 12 }} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}}
  />
</View>

    <ScrollView style={styles.partyLegendContainer} nestedScrollEnabled={true} showsVerticalScrollIndicator={true}>
  {displayedParties.length > 0 ? displayedParties.map((party, index) => (
    <View key={index} style={[styles.partyLegendItem, { marginBottom: 8 }]}>
      <View
        style={[
          styles.partyDot,
          {
            backgroundColor: CHART_COLORS[index % CHART_COLORS.length],
          },
        ]}
      />
      <Text style={[styles.partyLegendText, { flex: 1 }]} numberOfLines={2}>
        {party.card_name} (₹{Number(party.revenue || 0).toLocaleString("en-IN")})
      </Text>
    </View>
  )) : (
    <Text style={styles.partyLegendText}>No parties found.</Text>
  )}
    </ScrollView>
  </View>
</View>
 


</ScrollView>
</StateWrapper>
  );
}
else if (user?.role === "auditor") {
  return (
    <StateWrapper loading={loading || roleStatsLoading || chartLoading} error={error} onRetry={handleRetry}>
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.welcomeCard}
      >
        <View style={styles.decorCircle1} />
        <View style={styles.decorCircle2} />

        <Text style={styles.welcomeText}>Welcome back,</Text>
        <Text style={styles.userName}>
          {user?.name || user?.username}!
        </Text>

        <Text style={styles.welcomeSubtext}>
          Review pending orders, approve or reject them, and track your monthly activity.
        </Text>
      </LinearGradient>

      {/* Analytics Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Activity</Text>
      </View>

      <View style={{ paddingHorizontal: 16, marginBottom: 10 }}>
        <MonthPicker
          year={audYear}
          month={audMonth}
          onChangeYear={setAudYear}
          onChangeMonth={setaudMonth}   
        />
        {renderRoleStats()}
      </View>

     
      

    </ScrollView>
    </StateWrapper>
  );
}
else if (user?.role === "approver") {
  return (
    <StateWrapper loading={loading || roleStatsLoading || chartLoading} error={error} onRetry={handleRetry}>
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.welcomeCard}
      >
        <View style={styles.decorCircle1} />
        <View style={styles.decorCircle2} />

        <Text style={styles.welcomeText}>Welcome back,</Text>
        <Text style={styles.userName}>
          {user?.name || user?.username}!
        </Text>

        <Text style={styles.welcomeSubtext}>
          Review pending orders, approve or reject them, and track your monthly activity.
        </Text>
      </LinearGradient>

      {/* Analytics Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Activity</Text>
      </View>

      <View style={{ paddingHorizontal: 16, marginBottom: 10 }}>
        <MonthPicker
          year={audYear}
          month={audMonth}
          onChangeYear={setAudYear}
          onChangeMonth={setaudMonth}   
        />
        {renderRoleStats()}
      </View>

     
    </ScrollView>
    </StateWrapper>
  );
}
else if (user?.role === "billing") {
  return (
    <StateWrapper loading={loading || roleStatsLoading || chartLoading} error={error} onRetry={handleRetry}>
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.welcomeCard}
      >
        <View style={styles.decorCircle1} />
        <View style={styles.decorCircle2} />

        <Text style={styles.welcomeText}>Welcome back,</Text>
        <Text style={styles.userName}>
          {user?.name || user?.username}!
        </Text>

        <Text style={styles.welcomeSubtext}>
          Review pending orders, approve or reject them, and track your monthly activity.
        </Text> 
      </LinearGradient>

      {/* Analytics Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Activity</Text>
      </View>

      <View style={{ paddingHorizontal: 16, marginBottom: 10 }}>
        <MonthPicker
          year={audYear}
          month={audMonth}
          onChangeYear={setAudYear}
          onChangeMonth={setaudMonth}   
        />
        {renderRoleStats()}
      </View>


            
    </ScrollView>
    </StateWrapper>
  );
}
else{
return (

    <StateWrapper loading={loading || roleStatsLoading || chartLoading} error={error} onRetry={handleRetry}>
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.welcomeCard}
      >
        <View style={styles.decorCircle1} />
        <View style={styles.decorCircle2} />
        <Text style={styles.welcomeText}>Welcome back,</Text>
        <Text style={styles.userName}>{user?.name || user?.username}!</Text>
        <Text style={styles.welcomeSubtext}>
          Here's what's happening with your orders today.
        </Text>
      </LinearGradient>

      {/* Analytics Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Analytics</Text>
      </View>

        <View style={[styles.statsGrid, isNarrow && styles.statsGridWrap]}>
          {stats.map((stat, index) => (
            <AnimatedCard
              key={index}
              style={[
                styles.statCard,
                isNarrow && { width: (screenWidth - SPACING.md * 2 - SPACING.sm) / 2 },
              ]}
            >
              <View
                style={[
                  styles.statIcon,
                  { backgroundColor: `${stat.color}15` },
                ]}
              >
                <Ionicons
                  name={stat.icon as any}
                  size={24}
                  color={stat.color}
                />
              </View>
              <AnimatedNumber value={stat.value} style={styles.statValue} />
              <Text style={styles.statTitle}>{stat.title}</Text>
            </AnimatedCard>
          ))}
        </View>
      
      {chartData ? (
        <View style={styles.chartsContainer}>
          {/* Line chart with its own year picker */}
          <View style={styles.lineChartHeader}>
            <Text style={styles.chartSectionLabel}>Revenue Trend</Text>
            <Dropdown
              data={YEAR_OPTIONS}
              labelField="label"
              valueField="value"
              value={lineYear}
              onChange={(item) => setLineYear(item.value)}
              style={styles.yearDropdown}
              selectedTextStyle={styles.yearDropdownText}
            />
          </View>
          <SalesLineChart data={chartData.monthly_sales} />

          {/* Donut charts with their own month+year filter */}
          <View style={styles.donutFilterRow}>
            <Text style={styles.chartSectionLabel}>Overview</Text>
          </View>
          <MonthPicker
            year={donutYear}
            month={donutMonth}
            onChangeYear={setDonutYear}
            onChangeMonth={setDonutMonth}
          />
          <View style={styles.chartsGrid}>
            <View style={[styles.chartsRow, isNarrow && styles.chartsRowWrap]}>
              <StatusPieChart data={chartData?.status_distribution || []} />
              <CategorySalesChart data={chartData.category_sales} />
            </View>
            <TopPartiesChart data={chartData.top_parties} />
            <StatewiseBarChart data={chartData.statewise_orders} />
          </View>
        </View>
      ) : null}

      {/* <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          <Surface style={styles.actionCard}>
            <Ionicons name="add-circle" size={28} color={COLORS.primary} />
            <Text style={styles.actionText}>New Order</Text>
          </Surface>
          <Surface style={styles.actionCard}>
            <Ionicons name="search" size={28} color={COLORS.primary} />
            <Text style={styles.actionText}>Search</Text>
          </Surface>
          <Surface style={styles.actionCard}>
            <Ionicons name="stats-chart" size={28} color={COLORS.primary} />
            <Text style={styles.actionText}>Reports</Text>
          </Surface>
        </View>
      </View> */}
    </ScrollView>
    </StateWrapper>
  );
}
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  welcomeCard: {
    margin: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    position: "relative",
    overflow: "hidden",
  },
  decorCircle1: {
    position: "absolute",
    top: -30,
    right: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  decorCircle2: {
    position: "absolute",
    bottom: -20,
    left: -20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  welcomeText: {
    fontSize: 16,
    color: "rgba(255,255,255,0.8)",
  },
  userName: {
    fontSize: 26,
    fontWeight: "700",
    color: COLORS.textLight,
    marginTop: 4,
  },
  welcomeSubtext: {
    fontSize: 14,
    color: "rgba(255,255,255,0.7)",
    marginTop: 8,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  statsGridWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  statCard: {
    flex: 1,
    minWidth: 70,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    elevation: 2,
    alignItems: "center",
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
  },
  statTitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: "center",
  },
  chartsContainer: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
    marginBottom: SPACING.lg,
  },
  lineChartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  chartSectionLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.text,
  },
  yearDropdown: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    width: 100,
  },
  yearDropdownText: {
    fontSize: 15,
    color: COLORS.text,
  },
  donutFilterRow: {
    marginTop: SPACING.md,
    marginBottom: SPACING.xs,
  },
  chartsGrid: {
    gap: SPACING.sm,
  },
  chartsRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  chartsRowWrap: {
    flexDirection: "column",
  },
  section: {
    padding: SPACING.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  actionsRow: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  actionCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    alignItems: "center",
    elevation: 2,
  },
  actionText: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.text,
    marginTop: SPACING.sm,
  },
partyHeader: {
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  seeAllText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  badge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  partyGrid: {
    gap: 10,
  },
  partyCardWrapper: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#F1F5F9', // Subtle Border
    overflow: 'hidden', // Important for ripple effect
  },
  partyPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  partyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  partyTextContainer: {
    flex: 1,
  },
  partyMainName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  partySubName: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  partyChartCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    maxHeight: 240,
  },
  partyLegendContainer: {
    flex: 1,
    marginLeft: 20,
  },
  partyLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  partyDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  partyLegendText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  statSubtitle: {
  fontSize: 12,
  color: "#6B7280",
  marginTop: 2,
  fontWeight: "600",
},
analyticsHeader: {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  paddingHorizontal: SPACING.lg,
},

categoryDropdown: {
  width: 130,
  height: 36,
  backgroundColor: COLORS.surface,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: COLORS.border,
  paddingHorizontal: 8,
},

categoryDropdownText: {
  fontSize: 13,
  fontWeight: "600",
  color: COLORS.text,
},
  toggleRow: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 6,
    padding: 2,
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  toggleBtnActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 2,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  toggleTextActive: {
    color: COLORS.primary,
  },
});
