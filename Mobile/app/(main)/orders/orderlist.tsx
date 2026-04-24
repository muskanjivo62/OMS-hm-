import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  ApproveOr,
  OrderItemList,
  productService,
} from "@/src/services/order.service";
import { COLORS } from "@/constants/theme";
import { router } from "expo-router";
import Dropdown from "@/src/components/common/DropdownProps";
import { api } from "@/src/services/api";
import { storage } from "@/src/utils/storage";
import StateWrapper from "@/src/components/common/StateWrapper";
import { useAuth } from "@/src/context/AuthContext";
type OrderListTab = "pending" | "others";

const PENDING_STATUS_CODES = new Set([
  "BILLING",
  "BILLING_PENDING",
]);

export default function BillingOrderList() {
  const { user } = useAuth();
  const userRole = user?.role?.toLowerCase() || "";

  const [pendingActionType, setPendingActionType] = useState<
    "NEED_APPROVAL" | "BILLING_PENDING" | null
  >(null);

  const [orders, setOrders] = useState<OrderItemList[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OrderListTab>("pending");
  const [selectedFilter, setSelectedFilter] = useState<string | null>("ALL");
  const [parties, setParties] = useState<any[]>([]);
  const [selectedParties, setSelectedParties] = useState<string[]>([]);
  const [tempSelectedParties, setTempSelectedParties] = useState<string[]>([]);
  const [isPartyModalVisible, setIsPartyModalVisible] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [tempSelectedItems, setTempSelectedItems] = useState<string[]>([]);
  const [isItemModalVisible, setIsItemModalVisible] = useState(false);
  const [availableItems, setAvailableItems] = useState<string[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [tempSelectedStatuses, setTempSelectedStatuses] = useState<string[]>([]);
  const [isStatusModalVisible, setIsStatusModalVisible] = useState(false);
  const [loadingStatuses, setLoadingStatuses] = useState(true);
  const [actionLoading, setActionLoading] = useState<{
    id: number;
    type: "approve" | "reject" | "pending";
  } | null>(null);
  const [actionMenuVisible, setActionMenuVisible] = useState<number | null>(
    null,
  );

  // Reject Modal
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [pendingModalVisible, setPendingModalVisible] = useState(false);
  const [pendingReason, setPendingReason] = useState("");
  const [approvalSuccessModal, setApprovalSuccessModal] = useState(false);
  const [approvalResult, setApprovalResult] = useState<{
    message: string;
    orderNumber: string;
    sapDocNum?: string | number | null;
  } | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await productService.getOrders(0, undefined);

      const normalized = Array.isArray(data) ? data : [];
      let filtered = normalized;
      if (activeTab === "pending") {
        filtered = normalized.filter((order) => PENDING_STATUS_CODES.has(String(order.status || "").toUpperCase()));
      } else if (activeTab === "others") {
        filtered = normalized.filter((order) => !PENDING_STATUS_CODES.has(String(order.status || "").toUpperCase()));
      }

      console.log("datavalue" + JSON.stringify(filtered));
      setOrders(filtered);
    } catch (error) {
      console.log("Error loading orders:", error);
      setError("Failed to load orders. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openPendingModal = (orderId: number) => {
    setSelectedOrderId(orderId);
    setPendingReason("");
    setPendingModalVisible(true);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  useEffect(() => {
    const loadStatuses = async () => {
      try {
        setLoadingStatuses(true);
        const token = await storage.getAccessToken();
        const statusRes = await api.get('/orders/status/', token || undefined);
        if (Array.isArray(statusRes)) {
          setStatuses(statusRes);
        }
      } catch (error) {
        console.log("Error loading statuses:", error);
      } finally {
        setLoadingStatuses(false);
      }
    };
    loadStatuses();
  }, []);

  useEffect(() => {
    const uniqueParties = new Map();
    const itemsSet = new Set<string>();

    orders.forEach((order: any) => {
      if (order.card_code) {
        uniqueParties.set(order.card_code, {
          label: `${order.card_name} (${order.card_code})`,
          value: order.card_code,
        });
      }
      const orderItems = order.items || order.order_items || order.orderItems || [];
      orderItems.forEach((i: any) => {
        const iName = String(i.item_name || i.itemName || "").trim();
        if (iName) itemsSet.add(iName);
      });
    });

    setParties(Array.from(uniqueParties.values()).sort((a, b) => a.label.localeCompare(b.label)));
    setAvailableItems(Array.from(itemsSet).sort());
  }, [orders]);

  const getStatusName = (item: any) => String((item as any).status_display || item?.status_name || item?.status || "").trim();

  let partyLabel = " Party";
  if (selectedParties.length > 0) {
    if (selectedParties.length === 1) {
      const p = parties.find((p: any) => p.value === selectedParties[0]);
      if (p) partyLabel = `Party: ${p.label}`;
    } else {
      partyLabel = `${selectedParties.length} Parties Selected`;
    }
  }

  let itemLabel = " Item";
  if (selectedItems.length > 0) {
    itemLabel = selectedItems.length === 1
      ? `Item: ${selectedItems[0]}`
      : `${selectedItems.length} Items Selected`;
  }

  let statusLabel = " Status";
  if (selectedStatuses.length > 0) {
    statusLabel = selectedStatuses.length === 1
      ? `Status: ${selectedStatuses[0]}`
      : `${selectedStatuses.length} Statuses Selected`;
  }

  const dropdownOptions = [
    { label: "All Orders", value: "ALL" },
    { label: statusLabel, value: "__STATUS__" },
    { label: partyLabel, value: "__PARTY__" },
    { label: itemLabel, value: "__ITEM__" },
  ];

  const handleFilterChange = (val: string) => {
    setSelectedFilter(val);
    if (val === "__PARTY__") {
      setTempSelectedParties(selectedParties);
      setIsPartyModalVisible(true);
    } else if (val === "__ITEM__") {
      setTempSelectedItems(selectedItems);
      setIsItemModalVisible(true);
    } else if (val === "__STATUS__") {
      setTempSelectedStatuses(selectedStatuses);
      setIsStatusModalVisible(true);
    } else {
      setSelectedParties([]);
      setSelectedItems([]);
      setSelectedStatuses([]);
    }
  };

  const closePartyModal = () => {
    setIsPartyModalVisible(false);
    if (selectedParties.length === 0) setSelectedFilter("ALL");
  };

  const closeItemModal = () => {
    setIsItemModalVisible(false);
    if (selectedItems.length === 0) setSelectedFilter("ALL");
  };

  const closeStatusModal = () => {
    setIsStatusModalVisible(false);
    if (selectedStatuses.length === 0) setSelectedFilter("ALL");
  };

  const filteredOrders = orders.filter((item: any) => {
    if (selectedParties.length > 0 && !selectedParties.includes(item.card_code)) return false;
    if (selectedStatuses.length > 0 && !selectedStatuses.includes(getStatusName(item))) return false;
    if (selectedItems.length > 0) {
      const orderItems = item.items || item.order_items || item.orderItems || [];
      const hasItem = orderItems.some((i: any) => {
        const iName = String(i.item_name || i.itemName || "").trim().toLowerCase();
        return selectedItems.some(si => String(si).trim().toLowerCase() === iName);
      });
      if (!hasItem) return false;
    }
    return true;
  });

  const formatDate = (value?: string) => {
    if (!value) return "-";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleDateString("en-GB");
  };

  const getCategoryText = (item: OrderItemList) => {
    const fromCategories = item.categories || [];
    const categories =
      fromCategories.length > 0
        ? fromCategories
        : Array.from(
            new Set(
              (item.items || (item as any).order_items || (item as any).orderItems || [])
                .map((it: any) => String(it?.category || "").trim())
                .filter(Boolean),
            ),
          );

    if (categories.length === 0) return "-";
    if (categories.length <= 2) return categories.join(", ");
    return `${categories.slice(0, 2).join(", ")} +${categories.length - 2}`;
  };

  const handleApprove = (order: OrderItemList) => {
    console.log("Approve order:", order.id);
    const approveAction = async () => {
      try {
        setActionLoading({ id: order.id, type: "approve" });

        const payload: ApproveOr = {
          order_id: order.id,
          card_code: order.card_code,
          created_at: order.created_at,
          po_number: order.order_number,
          ship_to_address: order.ship_to_address,
          bill_to_address: order.bill_to_address,
          dispatch_from_id: order.dispatch_from_id,
          items: (order.items || (order as any).order_items || (order as any).orderItems || []) as any,
        };

        const res = await productService.sapApproveOrder(payload);
        console.log("Approval response:", JSON.stringify(res));
        console.log("Approval response:", JSON.stringify(res));
        
        if (!res?.success) {
          let errorMessage = "Approval failed";
          try {
            setActionLoading({ id: order.id, type: "approve" });
            

            const approvalItems = (Array.isArray(order.items) ? order.items : []).flatMap(
              (item: any) => {
                const schemeQty = Number(item?.qty_scheme) || 0;
                const derivedSchemeVisible =
                  Boolean(item?.is_scheme_visible) ||
                  (Boolean(item?.scheme_id ?? item?.scheme) && schemeQty > 0);
                const baseItem = {
                  ...item,
                  is_scheme_visible: derivedSchemeVisible,
                };
                const hasSchemeLine =
                  derivedSchemeVisible &&
                  Boolean(item?.scheme_item_code) &&
                  schemeQty > 0;

                if (!hasSchemeLine) {
                  return [baseItem];
                }

                return [
                  baseItem,
                  {
                    id: `${item.id ?? item.item_code}-scheme`,
                    item_code: String(item.scheme_item_code),
                    item_name: item.scheme_name || String(item.scheme_item_code),
                    category: item.category || "",
                    brand: item.brand || "",
                    variety: item.variety || "",
                    item_type: "SCHEME",
                    qty: String(item.qty_scheme ?? 0),
                    pcs: String(item.qty_scheme ?? 0),
                    boxes: String(item.qty_scheme ?? 0),
                    ltrs: String(item.qty_scheme ?? 0),
                    basic_price: "0.00",
                    market_price: "0.00",
                    total: "0.00",
                    tax_rate: "0.00",
                    is_scheme_visible: true,
                    is_scheme_line: true,
                    parent_item_code: String(item.item_code || ""),
                    order: order.id,
                    scheme_id: item.scheme_id ?? item.scheme ?? null,
                    scheme_name: item.scheme_name || null,
                    scheme: item.scheme_id ?? item.scheme ?? null,
                  },
                ];
              },
            );

            const payload: ApproveOr = {
              order_id: order.id,
              card_code: order.card_code,
              created_at: order.created_at,
              po_number: order.order_number,
              ship_to_address: order.ship_to_address,
              bill_to_address: order.bill_to_address,
              dispatch_from_id: order.dispatch_from_id,
              items: approvalItems,
            };
            
            console.log("printvalue"+JSON.stringify(payload));  
            const res = await productService.sapApproveOrder(payload);
            console.log("Approval response:", JSON.stringify(res));
            console.log("Approval response:", JSON.stringify(res));
              
            if (!res?.success) {
              let errorMessage = "Approval failed";
              try {
                const sapError = JSON.parse(res?.data?.error || "{}");
                errorMessage =
                  sapError?.error?.message ||
                  res?.message ||
                  res?.data?.error ||
                  "Approval failed";
              } catch {
                errorMessage = res?.message || res?.data?.error || "Approval failed";
              }
              throw new Error(errorMessage);
            }

            await productService.updatestatus(order.id, "9", "approved by billing");

            setApprovalResult({
              message: res?.message || "Order approved and pushed to SAP successfully",
              orderNumber: order.order_number,
              sapDocNum: res?.data?.DocNum ?? null,
            });
            setApprovalSuccessModal(true);
            loadOrders();
          } catch (err) {
            console.log(err);

            if (err instanceof Error) {
              Alert.alert("Error", err.message);
            } else {
              Alert.alert("Error", "Approval failed");
            }
          } finally {
            setActionLoading(null);
          }
          throw new Error(errorMessage);
        }

        if (Platform.OS === "web") {
          window.alert("Order approved");
          await productService.updatestatus(selectedOrderId!, "9", "Approved by SAP"  );


        } else {
          Alert.alert("Success", "Order approved");
        }

        loadOrders();
      } catch (err) {
        console.log(err);

        const msg = err instanceof Error ? err.message : "Approval failed";
        if (Platform.OS === "web") {
          window.alert(msg);
        } else {
          Alert.alert("Error", msg);
        }
      } finally {
        setActionLoading(null);
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm(`Approve order ${order.order_number}?`)) {
        approveAction();
      }
    } else {
      Alert.alert("Approve Order", `Approve order ${order.order_number}?`, [
        { text: "Cancel", style: "cancel" },
        { text: "Approve", onPress: approveAction },
      ]);
    }
  };

  const openRejectModal = (orderId: number) => {
    setSelectedOrderId(orderId);
    setRejectReason("");
    setRejectModalVisible(true);
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      if (Platform.OS === "web") {
        window.alert("Please enter rejection reason");
      } else {
        Alert.alert("Error", "Please enter rejection reason");
      }
      return;
    }

    try {
      setActionLoading({ id: selectedOrderId!, type: "reject" });
      await productService.updatestatus(selectedOrderId!, "8", rejectReason);
      setRejectModalVisible(false);
      if (Platform.OS === "web") {
        window.alert("Order rejected");
      } else {
        Alert.alert("Success", "Order rejected");
      }
      loadOrders();
    } catch (error) {
      console.log("Error rejecting:", error);
      if (Platform.OS === "web") {
        window.alert("Failed to reject order");
      } else {
        Alert.alert("Error", "Failed to reject order");
      }
    } finally {
      setActionLoading(null);
    }
  };

  const handlePending = async () => {
    if (!pendingReason.trim()) {
      if (Platform.OS === "web") {
        window.alert("Please provide pending reason");
      } else {
        Alert.alert("Error", "Please provide pending reason");
      }
      return;
    }

    try {
      setActionLoading({ id: selectedOrderId!, type: "pending" });
      const statusCode = pendingActionType === "NEED_APPROVAL" ? "2" : "3";
      await productService.updatestatus(selectedOrderId!, statusCode, pendingReason);
      setPendingModalVisible(false);
      if (Platform.OS === "web") {
        window.alert("Order status updated");
      } else {
        Alert.alert("Success", "Order status updated");
      }
      loadOrders();
    } catch (error) {
      console.log("Error pending:", error);
      if (Platform.OS === "web") {
        window.alert("Failed to update status");
      } else {
        Alert.alert("Error", "Failed to update status");
      }
    } finally {
      setActionLoading(null);
    }
  };

  const renderOrder = ({ item }: { item: OrderItemList }) => (
    <TouchableOpacity
      onPress={() =>
        router.push({
          pathname: "/orders/orderdetails",
          params: { orderId: item.id, from: "orders/orderlist" },
        })
      }
      style={styles.orderCard}
      activeOpacity={0.85}
    >
      <View style={styles.orderHeader}>
        <View style={styles.orderNumberWrap}>
          <Text style={styles.orderNumber}>{item.order_number}</Text>
          <Text style={styles.createdText}>
            Created: {formatDate(item.created_at)}
          </Text>
        </View>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>
            {(item as any).status_display || item.status}
          </Text>
        </View>
      </View>

      <Text style={styles.cardName}>{item.card_name}</Text>
      <Text style={styles.cardCode}>{item.card_code}</Text>

      <View style={styles.metaWrap}>
        <View style={styles.metaChip}>
          <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
          <Text style={styles.metaText}>
            Delivery: {formatDate(item.delivery_date)}
          </Text>
        </View>
        <View style={styles.metaChip}>
          <Ionicons name="cube-outline" size={14} color={COLORS.primary} />
          <Text style={styles.metaText}>{item.items_count || 0} items</Text>
        </View>
      </View>

      <View style={styles.metaWrap}>
        <View style={styles.metaChip}>
          <Ionicons name="pricetags-outline" size={14} color={COLORS.primary} />
          <Text style={styles.metaText}>Category: {getCategoryText(item)}</Text>
        </View>
        <View style={styles.metaChip}>
          <Ionicons
            name="document-text-outline"
            size={14}
            color={COLORS.primary}
          />
          <Text style={styles.metaText}>PO: {item.po_number || "-"}</Text>
        </View>
      </View>

      <View style={styles.amountRow}>
        <Text style={styles.amountLabel}>Total Amount</Text>
        <Text style={styles.amountValue}>₹{item.total_amount}</Text>
      </View>

      {activeTab === "pending" && (
        <>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.rejectBtn]}
              onPress={() => openRejectModal(item.id)}
              disabled={actionLoading !== null}
            >
              {actionLoading?.id === item.id && actionLoading.type === "reject" ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="close-outline" size={18} color="#fff" />
                  <Text style={styles.actionBtnText}>Reject</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.approveBtn]}
              onPress={() => handleApprove(item)}
              disabled={actionLoading !== null}
            >
              {actionLoading?.id === item.id && actionLoading.type === "approve" ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-outline" size={18} color="#fff" />
                  <Text style={styles.actionBtnText}>Accept</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.moreBtn]}
              onPress={() =>
                setActionMenuVisible(actionMenuVisible === item.id ? null : item.id)
              }
            >
              <Ionicons name="ellipsis-vertical" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>More</Text>
            </TouchableOpacity>
          </View>
          <View>
            {actionMenuVisible === item.id && (
              <View style={styles.dropdownMenu}>
                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setActionMenuVisible(null);
                    setPendingActionType("NEED_APPROVAL");
                    openPendingModal(item.id);
                  }}>
                  <Text style={styles.dropdownText}>Need Approval</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setActionMenuVisible(null);
                    setPendingActionType("BILLING_PENDING");
                    openPendingModal(item.id);
                  }}
                >
                  <Text style={styles.dropdownText}>Billing Pending</Text>
                </TouchableOpacity>

                <View style={styles.dropdownDivider} />

                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setActionMenuVisible(null);
                    router.push({
                      pathname: "/orders/orderdetails",
                      params: { orderId: item.id, from: "orders/orderlist" },
                    });
                  }}>
                  <Text style={styles.dropdownText}>Order Details</Text>
                </TouchableOpacity>

                {userRole === "billing" && (
                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setActionMenuVisible(null);
                      router.push({
                        pathname: "/orders/create",
                        params: { orderId: item.id, mode: "edit" },
                      });
                    }}
                  >
                    <Text style={styles.dropdownText}>Edit Order</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        </>
      )}

      {activeTab === "others" && (
        <>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.moreBtn]}
              onPress={() =>
                setActionMenuVisible(actionMenuVisible === item.id ? null : item.id)
              }
            >
              <Ionicons name="ellipsis-vertical" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>More</Text>
            </TouchableOpacity>
          </View>
          <View>
            {actionMenuVisible === item.id && (
              <View style={styles.dropdownMenu}>
                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setActionMenuVisible(null);
                    router.push({
                      pathname: "/orders/orderdetails",
                      params: { orderId: item.id, from: "orders/orderlist" },
                    });
                  }}
                >
                  <Text style={styles.dropdownText}>Order Details</Text>
                </TouchableOpacity>

                {userRole === "billing" && (
                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setActionMenuVisible(null);
                      router.push({
                        pathname: "/orders/create",
                        params: { orderId: item.id, mode: "edit" },
                      });
                    }}
                  >
                    <Text style={styles.dropdownText}>Edit Order</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        </>
      )}
    </TouchableOpacity>
  );

  const renderEmpty = () => {
    let msg = activeTab === "pending"
      ? "No pending orders"
      : "No orders found";
    if (selectedParties.length > 0 || selectedItems.length > 0 || selectedStatuses.length > 0) {
      msg = "No orders found for selected filters";
    }
    return (
      <View style={styles.emptyContainer}>
        <Ionicons
          name={activeTab === "pending" ? "checkmark-done-circle-outline" : "filter-outline"}
          size={64}
          color={COLORS.textLight}
        />
        <Text style={styles.emptyText}>{msg}</Text>
      </View>
    );
  };

  return (
    <StateWrapper loading={(loading || loadingItems || loadingStatuses) && !refreshing} error={error} onRetry={loadOrders}>
    <View style={styles.container}>
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "pending" && styles.activePendingTab]}
          onPress={() => {
            setActiveTab("pending");
            setSelectedFilter("ALL");
            setSelectedParties([]);
            setSelectedItems([]);
            setSelectedStatuses([]);
          }}
        >
          <Text
            style={[styles.tabText, activeTab === "pending" && styles.activeTabText]}
          >
            Pending
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "others" && styles.activeOthersTab]}
          onPress={() => {
            setActiveTab("others");
            setSelectedFilter("ALL");
            setSelectedParties([]);
            setSelectedItems([]);
            setSelectedStatuses([]);
          }}
        >
          <Text
            style={[styles.tabText, activeTab === "others" && styles.activeTabText]}
          >
            Others
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterWrap}>
        <Dropdown
          label="Filter By"
          data={dropdownOptions}
          value={selectedFilter || "ALL"}
          onChange={handleFilterChange}
          placeholder="All orders"
          searchable={false}
        />
      </View>

      {/* Orders Count */}
      {!loading && filteredOrders.length > 0 && (
        <View style={styles.countBar}>
          <Text style={styles.countText}>
            {filteredOrders.length} order{filteredOrders.length > 1 ? "s" : ""} found
          </Text>
        </View>
      )}

      {/* Orders List */}
      <FlatList
        data={filteredOrders}
        renderItem={renderOrder}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />

      {/* Reject Modal */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Reject Order</Text>
            <Text style={styles.modalSubtitle}>
              Please provide a reason for rejection:
            </Text>

            <TextInput
              style={styles.reasonInput}
              placeholder="Enter reason..."
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setRejectModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, styles.confirmRejectBtn]}
                onPress={() => handleReject()}
                disabled={actionLoading !== null}
              >
                {actionLoading?.type === "reject" ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.confirmRejectText}>Reject Order</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={approvalSuccessModal && !!approvalResult}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          setApprovalSuccessModal(false);
          setApprovalResult(null);
        }}
      >
        <View style={styles.successModalOverlay}>
          <View style={styles.successModalBox}>
            <LinearGradient
              colors={["#1E3A5F", "#2563EB"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.successModalHeader}
            >
              <View style={styles.successDecorCircle1} />
              <View style={styles.successDecorCircle2} />

              <View style={styles.successIconBadge}>
                <Ionicons name="checkmark-circle" size={48} color="#fff" />
              </View>

              <Text style={styles.successHeaderTitle}>Approved In SAP</Text>
              <Text style={styles.successHeaderSub}>
                Sales quotation created successfully
              </Text>
            </LinearGradient>

            <View style={styles.successModalBody}>
              <View style={styles.successInfoBox}>
                <Ionicons name="receipt-outline" size={14} color={COLORS.textSecondary} />
                <View style={{ marginLeft: 8 }}>
                  <Text style={styles.successInfoLabel}>Order Number</Text>
                  <Text style={styles.successInfoValue}>
                    {approvalResult?.orderNumber}
                  </Text>
                </View>
              </View>

              {!!approvalResult?.sapDocNum && (
                <View style={styles.successInfoBox}>
                  <Ionicons
                    name="document-text-outline"
                    size={14}
                    color={COLORS.textSecondary}
                  />
                  <View style={{ marginLeft: 8 }}>
                    <Text style={styles.successInfoLabel}>SALES Quotation No.</Text>
                    <Text style={styles.successInfoValue}>
                      {approvalResult.sapDocNum}
                    </Text>
                  </View>
                </View>
              )}

              <Text style={styles.successMessage}>{approvalResult?.message}</Text>

              <TouchableOpacity
                style={styles.successPrimaryBtn}
                onPress={() => {
                  setApprovalSuccessModal(false);
                  setApprovalResult(null);
                }}
              >
                <LinearGradient
                  colors={["#1E3A5F", "#2563EB"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.successPrimaryGradient}
                >
                  <Ionicons name="checkmark-done-outline" size={18} color="#fff" />
                  <Text style={styles.successPrimaryText}>Done</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.successSecondaryBtn}
                onPress={() => {
                  setApprovalSuccessModal(false);
                  setApprovalResult(null);
                  loadOrders();
                }}
              >
                <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
                <Text style={styles.successSecondaryText}>Refresh Orders</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Pending Modal */}
      <Modal
        visible={pendingModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPendingModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={{ color: "#000", fontWeight: "600" }}>
              {pendingActionType?.toUpperCase() === "NEED_APPROVAL"
                ? "Mark as Need Approval"
                : "Mark as Billing Pending"}
            </Text>

            <Text style={styles.modalSubtitle}>
              Please provide pending reason:
            </Text>

            <TextInput
              style={styles.reasonInput}
              placeholder="Enter reason..."
              value={pendingReason}
              onChangeText={setPendingReason}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setPendingModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, styles.pendingBtn]}
                onPress={handleReject}
                disabled={actionLoading !== null}
              >
                {actionLoading?.type === "reject" ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontWeight: "600" }}>
                    Mark Pending
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Party Selection Modal */}
      <Modal visible={isPartyModalVisible} transparent animationType="slide" onRequestClose={closePartyModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Party</Text>
            <FlatList
              data={parties}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => {
                const isSelected = tempSelectedParties.includes(item.value);
                return (
                  <TouchableOpacity
                    style={[
                      styles.modalListItem,
                      { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
                      isSelected && styles.modalListItemSelected,
                    ]}
                    onPress={() => {
                      const val = item.value;
                      setTempSelectedParties(prev => prev.includes(val) ? prev.filter(p => p !== val) : [...prev, val]);
                    }}
                  >
                    <Text style={isSelected ? styles.modalListTextSelected : styles.modalListText}>
                      {item.label}
                    </Text>
                    {isSelected && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                  </TouchableOpacity>
                );
              }}
              style={{ maxHeight: 300 }}
              ListEmptyComponent={
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ color: COLORS.textSecondary }}>No parties found</Text>
                </View>
              }
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtn} onPress={closePartyModal}>
                <Text>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={() => {
                  setSelectedParties(tempSelectedParties);
                  setIsPartyModalVisible(false);
                  if (tempSelectedParties.length === 0) setSelectedFilter("ALL");
                }}
              >
                <Text style={{ color: "white", textAlign: "center" }}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Item Selection Modal */}
      <Modal visible={isItemModalVisible} transparent animationType="slide" onRequestClose={closeItemModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Item</Text>
            <FlatList
              data={availableItems}
              keyExtractor={(item) => item as string}
              renderItem={({ item }) => {
                const isSelected = tempSelectedItems.includes(item as string);
                return (
                <TouchableOpacity
                  style={[
                    styles.modalListItem,
                    { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
                    isSelected && styles.modalListItemSelected,
                  ]}
                  onPress={() => {
                    const val = item as string;
                    setTempSelectedItems(prev => prev.includes(val) ? prev.filter(i => i !== val) : [...prev, val]);
                  }}
                >
                  <Text style={isSelected ? styles.modalListTextSelected : styles.modalListText}>
                    {item}
                  </Text>
                  {isSelected && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                </TouchableOpacity>
                );
              }}
              style={{ maxHeight: 300 }}
              ListEmptyComponent={
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ color: COLORS.textSecondary }}>No items found</Text>
                </View>
              }
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtn} onPress={closeItemModal}>
                <Text>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={() => {
                  setSelectedItems(tempSelectedItems);
                  setIsItemModalVisible(false);
                  if (tempSelectedItems.length === 0) setSelectedFilter("ALL");
                }}
              >
                <Text style={{ color: "white", textAlign: "center" }}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Status Selection Modal */}
      <Modal visible={isStatusModalVisible} transparent animationType="slide" onRequestClose={closeStatusModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Status</Text>
            <FlatList
              data={statuses}
              keyExtractor={(item) => item.name}
              renderItem={({ item }) => {
                const isSelected = tempSelectedStatuses.includes(item.name);
                return (
                  <TouchableOpacity
                    style={[
                      styles.modalListItem,
                      { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
                      isSelected && styles.modalListItemSelected,
                    ]}
                    onPress={() => {
                      const val = item.name;
                      setTempSelectedStatuses(prev => prev.includes(val) ? prev.filter(p => p !== val) : [...prev, val]);
                    }}
                  >
                    <Text style={isSelected ? styles.modalListTextSelected : styles.modalListText}>
                      {item.name}
                    </Text>
                    {isSelected && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                  </TouchableOpacity>
                );
              }}
              style={{ maxHeight: 300 }}
              ListEmptyComponent={
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ color: COLORS.textSecondary }}>No statuses found</Text>
                </View>
              }
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtn} onPress={closeStatusModal}>
                <Text>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={() => {
                  setSelectedStatuses(tempSelectedStatuses);
                  setIsStatusModalVisible(false);
                  if (tempSelectedStatuses.length === 0) setSelectedFilter("ALL");
                }}
              >
                <Text style={{ color: "white", textAlign: "center" }}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
    </StateWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    padding: 12,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    alignItems: "center",
  },
  activePendingTab: {
    backgroundColor: COLORS.warning,
  },
  activeOthersTab: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  activeTabText: {
    color: "#fff",
  },
  filterWrap: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  countBar: {
    backgroundColor: COLORS.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  countText: {
    color: "#fff",
    fontWeight: "500",
    textAlign: "center",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  orderCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  orderNumberWrap: {
    flex: 1,
    paddingRight: 8,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  createdText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
  },
  statusText: {
    color: COLORS.primaryDark,
    fontSize: 10,
    fontWeight: "700",
  },
  cardName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  cardCode: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  metaWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  amountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  amountLabel: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  amountValue: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },

  approveBtn: {
    backgroundColor: COLORS.success,
  },

  pendingBtn: {
    backgroundColor: COLORS.warning,
  },

  needapproveBtn: {
    backgroundColor: COLORS.warning,
  },

  rejectBtn: {
    backgroundColor: COLORS.error,
  },

  actionBtnText: {
    color: "#fff",
    fontWeight: "600",
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textLight,
    marginTop: 16,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },

  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 24,
    width: "90%",
    maxWidth: 400,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 8,
  },

  modalSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 16,
  },

  reasonInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    marginBottom: 16,
  },

  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  successModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.65)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  successModalBox: {
    backgroundColor: "#fff",
    borderRadius: 24,
    width: "100%",
    maxWidth: 420,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.25,
    shadowRadius: 40,
    elevation: 20,
  },
  successModalHeader: {
    paddingTop: 36,
    paddingBottom: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    overflow: "hidden",
  },
  successDecorCircle1: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.07)",
    top: -50,
    right: -40,
  },
  successDecorCircle2: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.05)",
    bottom: -30,
    left: -20,
  },
  successIconBadge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
  },
  successHeaderTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  successHeaderSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
    lineHeight: 18,
  },
  successModalBody: {
    padding: 24,
    alignItems: "center",
  },
  successInfoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primaryLighter,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
    width: "100%",
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  successInfoLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  successInfoValue: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.primary,
  },
  successMessage: {
    fontSize: 15,
    color: COLORS.text,
    textAlign: "center",
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 20,
  },
  successPrimaryBtn: {
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 12,
  },
  successPrimaryGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  successPrimaryText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
    marginLeft: 8,
  },
  successSecondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  successSecondaryText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },

  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },

  cancelBtn: {
    backgroundColor: COLORS.background,
  },

  cancelBtnText: {
    color: COLORS.text,
    fontWeight: "600",
  },

  confirmRejectBtn: {
    backgroundColor: COLORS.error,
  },

  confirmRejectText: {
    color: "#fff",
    fontWeight: "600",
  },
  moreBtn: {
    backgroundColor: "#607D8B",
  },

  dropdownMenu: {
    backgroundColor: "#fff",
    borderRadius: 10,
    marginTop: 8,
    paddingVertical: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },

  dropdownDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 14,
  },

  dropdownText: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  modalListItem: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalListItemSelected: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 8,
    borderBottomWidth: 0,
  },
  modalListText: {
    fontSize: 14,
    color: COLORS.text,
  },
  modalListTextSelected: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primaryDark,
  },
  modalBtnPrimary: {
    backgroundColor: COLORS.primary,
  },
});
