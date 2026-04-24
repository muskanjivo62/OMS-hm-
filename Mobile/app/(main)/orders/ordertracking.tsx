import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { OrderItemList, orderService } from "@/src/services/order.service";
import { COLORS } from "@/constants/theme";
import { useRouter, useFocusEffect } from "expo-router";
import Dropdown from "@/src/components/common/DropdownProps";
import { api } from "@/src/services/api";
import { storage } from "@/src/utils/storage";
import { useAuth } from "@/src/context/AuthContext";
import StateWrapper from "@/src/components/common/StateWrapper";

export default function OrderTrackingScreen() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderItemList[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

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

  const [assignedProducts, setAssignedProducts] = useState<string[]>([]);
  const [assignedParties, setAssignedParties] = useState<any[]>([]);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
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

      return () => {
        setSelectedStatus("ALL");
        setSelectedParties([]);
        setSelectedItems([]);
        setSelectedStatuses([]);
        setTempSelectedParties([]);
        setTempSelectedItems([]);
        setTempSelectedStatuses([]);
      };
    }, [])
  );

  const loadOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await orderService.getOrderbyuserid();

      console.log("datavalue" + JSON.stringify(data));
      setOrders(data);
    } catch (error) {
      console.log("Error loading orders:", error);
      setError("Failed to load orders. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const loadAssignedData = async () => {
      if (!user?.id) return;
      setLoadingItems(true);
      try {
        const token = await storage.getAccessToken();
        
        // 1. Load User's Assigned Parties
        const partiesData = await orderService.getParties().catch(() => []);
        const formattedParties = Array.isArray(partiesData) ? partiesData : [];
        setAssignedParties(formattedParties);

        // 2. Load User's Assigned Products
        const userPartiesRes = await api.get(`/auth/users/${user.id}/parties/`, token || undefined);
        
        let cardCodes: string[] = [];
        if (userPartiesRes?.success && userPartiesRes?.data?.card_codes) {
          cardCodes = userPartiesRes.data.card_codes;
        } else if (Array.isArray(userPartiesRes)) {
          cardCodes = userPartiesRes.map((p: any) => p.card_code || p).filter(Boolean);
        }
        
        if (cardCodes.length > 0) {
          const productPromises = cardCodes.map((code: string) => 
            api.get(`/auth/parties/${code}/products/`, token || undefined).catch(() => null)
          );
          const results = await Promise.all(productPromises);
          
          const itemsSet = new Set<string>();
          results.forEach((res: any) => {
            let products: any[] = [];
            if (res?.success && res?.data?.products) {
              products = res.data.products;
            } else if (res?.data && Array.isArray(res.data)) {
              products = res.data;
            } else if (Array.isArray(res)) {
              products = res;
            }
            products.forEach((p: any) => {
              const iName = String(p.item_name || p.itemName || "").trim();
              if (iName) itemsSet.add(iName);
            });
          });
          setAssignedProducts(Array.from(itemsSet));
        }
      } catch (error) {
        console.log("Error loading assigned data:", error);
      } finally {
        setLoadingItems(false);
      }
    };
    loadAssignedData();
  }, [user?.id]);

  useEffect(() => {
    const uniqueParties = new Map();

    // Include explicitly assigned parties first
    assignedParties.forEach((p: any) => {
      if (p.value) {
        uniqueParties.set(p.value, {
          label: p.label,
          value: p.value,
        });
      }
    });

    setParties(Array.from(uniqueParties.values()).sort((a, b) => a.label.localeCompare(b.label)));
    setAvailableItems(Array.from(new Set<string>(assignedProducts)).sort());
  }, [assignedProducts, assignedParties]);

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const getStatusName = (item: any) => String(item?.status_name || "").trim();

  const formatDate = (value?: string) => {
    if (!value) return "-";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleDateString("en-GB");
  };

  const getCategoryText = (item: OrderItemList) => {
    const categories = item.categories || [];
    if (categories.length === 0) return "-";
    if (categories.length <= 2) return categories.join(", ");
    return `${categories.slice(0, 2).join(", ")} +${categories.length - 2}`;
  };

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

  let statusLabel = " Statuses";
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
    setSelectedStatus(val);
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
    if (selectedParties.length === 0) setSelectedStatus("ALL");
  };

  const closeItemModal = () => {
    setIsItemModalVisible(false);
    if (selectedItems.length === 0) setSelectedStatus("ALL");
  };

  const closeStatusModal = () => {
    setIsStatusModalVisible(false);
    if (selectedStatuses.length === 0) setSelectedStatus("ALL");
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

  const renderOrder = ({ item }: { item: OrderItemList }) => (
    <TouchableOpacity
      style={styles.orderCard}
      activeOpacity={0.8}
      // onPress={() =>
      //   // router.push({
      //   //   pathname: "/orders/orderflow",
      //   //   params: { orderId: item.id },
      //   // })
      // }
    >
      {/* Header */}
      <View style={styles.orderHeader}>
        <View style={styles.orderNumberWrap}>
          <Text style={styles.orderNumber}>{item.order_number}</Text>
          <Text style={styles.createdText}>
            Created: {formatDate(item.created_at)}
          </Text>
        </View>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>{(item as any).status_name}</Text>
        </View>
      </View>

      {/* Party Info */}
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
          <Ionicons name="document-text-outline" size={14} color={COLORS.primary} />
          <Text style={styles.metaText}>PO: {item.po_number || "-"}</Text>
        </View>
      </View>

      {/* Amount */}
      <View style={styles.amountRow}>
        <Text style={styles.amountLabel}>Total Amount</Text>
        <Text style={styles.amountValue}>₹{item.total_amount}</Text>
      </View>
      {/* Actions */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.detailsBtn]}
          onPress={() => {
            router.push({
              pathname: "/orders/orderdetails",
              params: { orderId: item.id, from: "orders/ordertracking" },
            });
          }}
        >
          <Ionicons name="eye-outline" size={18} color="#fff" />
          <Text style={styles.actionBtnText}>View Details</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.progressBtn]}
          onPress={() => {
            router.push({
              pathname: "/orders/orderprogress",
              params: { orderId: item.id },
            });
          }}
        >
          <Ionicons name="git-branch-outline" size={18} color="#fff" />
          <Text style={styles.actionBtnText}>View Progress</Text>
        </TouchableOpacity>
      </View>

      {getStatusName(item).toLowerCase().includes("reject") && (
        <View style={[styles.actionRow, { marginTop: 8 }]}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: COLORS.error }]}
            onPress={() => {
              router.push({
                pathname: "/orders/create",
                params: { orderId: item.id, mode: "edit" },
              });
            }}
          >
            <Ionicons name="create-outline" size={18} color="#fff" />
            <Text style={styles.actionBtnText}>Edit / Re-order</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );

  const renderEmpty = () => {
    let msg = "No orders found";
    if (selectedParties.length > 0 || selectedItems.length > 0 || selectedStatuses.length > 0) {
      msg = "No orders found for selected filters";
    }
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="filter-outline" size={52} color={COLORS.textSecondary} />
        <Text style={styles.emptyText}>{msg}</Text>
      </View>
    );
  };

  return (
    <StateWrapper loading={(loading || loadingItems || loadingStatuses) && !refreshing} error={error} onRetry={loadOrders}>
    <View style={styles.container}>
      <View style={styles.filterWrap}>
        <Dropdown
          label="Filter By"
          data={dropdownOptions}
          value={selectedStatus || "ALL"}
          onChange={handleFilterChange}
          placeholder="All orders"
          searchable={false}
        />
      </View>

      {/* Orders Count */}
      {!loading && filteredOrders.length > 0 && (
        <View style={styles.countBar}>
          <Text style={styles.countText}>
            {filteredOrders.length} order{filteredOrders.length > 1 ? "s" : ""}{" "}
            found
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
                  if (tempSelectedParties.length === 0) setSelectedStatus("ALL");
                }}
              >
                <Text style={{ color: "white" }}>OK</Text>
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
                  if (tempSelectedItems.length === 0) setSelectedStatus("ALL");
                }}
              >
                <Text style={{ color: "white" }}>OK</Text>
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
                  if (tempSelectedStatuses.length === 0) setSelectedStatus("ALL");
                }}
              >
                <Text style={{ color: "white" }}>OK</Text>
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
  actionRow: {
    flexDirection: "row",
    marginTop: 16,
    gap: 12,
  },

  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },

  detailsBtn: {
    backgroundColor: COLORS.primary,
  },

  progressBtn: {
    backgroundColor: "#4CAF50",
  },

  actionBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  countBar: {
    backgroundColor: COLORS.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  filterWrap: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingTop: 8,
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
    color: COLORS.textSecondary,
  },
  amountValue: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    gap: 10,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textSecondary,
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
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 16,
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
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 20,
    gap: 12,
  },
  modalBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: COLORS.background,
  },
  modalBtnPrimary: {
    backgroundColor: COLORS.primary,
  },
});
