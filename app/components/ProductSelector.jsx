import {
  BlockStack,
  Text,
  Button,
  Modal,
  Avatar,
  TextField,
  Checkbox,
} from "@shopify/polaris";
import { useState, useCallback, useMemo } from "react";

function updateDiscountProducts(discountSet, selectedDiscount, updater) {
  return {
    ...discountSet,
    discountData: discountSet.discountData.map((discount, i) =>
      i === selectedDiscount ? updater(discount) : discount
    ),
  };
}

export default function ProductSelector({
  active,
  setActive,
  products,
  setDiscountSet,
  selectedDiscount,
  ButtonText,
  limitToSelection = false,
  discountSet,
  isGift = false,
  classNames,
}) {
  const [modalVisible, setModalVisible] = useState(false);

  const selectedProducts = useMemo(() => {
    const discount = discountSet.discountData[selectedDiscount];
    if (!discount) return [];

    if (isGift) {
      return discount.giftConfig?.giftProduct
        ? [discount.giftConfig.giftProduct]
        : [];
    }
    return discount.products || [];
  }, [discountSet, selectedDiscount, isGift]);

  const toggleVariantSelection = useCallback(
    (variant, product) => {
      const already = selectedProducts.some((p) => p.id === variant.id);

      if (!isGift) {
        if (selectedProducts.length >= limitToSelection && !already) {
          setModalVisible(true);
          return;
        }

        setDiscountSet((prev) =>
          updateDiscountProducts(
            prev,
            selectedDiscount,
            (discount) => ({
              ...discount,
              products: already
                ? discount.products.filter((p) => p.id !== variant.id)
                : [
                    ...discount.products,
                    { ...variant, productTitle: product.title, quantity: 1 },
                  ],
            })
          )
        );
      } else {
        setDiscountSet((prev) =>
          updateDiscountProducts(
            prev,
            selectedDiscount,
            (discount) => ({
              ...discount,
              giftConfig: {
                ...discount.giftConfig,
                giftProduct: {
                  ...variant,
                  productTitle: product.title,
                  quantity: 1,
                },
              },
            })
          )
        );
      }
    },
    [selectedProducts, setDiscountSet, limitToSelection, selectedDiscount, isGift]
  );

  const toggleProductSelection = useCallback(
    (product) => {
      const already = selectedProducts.some((p) => p.id === product.id);

      if (!isGift) {
        if (selectedProducts.length >= limitToSelection && !already) {
          setModalVisible(true);
          return;
        }

        setDiscountSet((prev) =>
          updateDiscountProducts(
            prev,
            selectedDiscount,
            (discount) => ({
              ...discount,
              products: already
                ? discount.products.filter((p) => p.id !== product.id)
                : [...discount.products, { ...product, quantity: 1 }],
            })
          )
        );
      } else {
        setDiscountSet((prev) =>
          updateDiscountProducts(
            prev,
            selectedDiscount,
            (discount) => ({
              ...discount,
              giftConfig: {
                ...discount.giftConfig,
                giftProduct: { ...product, quantity: 1 },
              },
            })
          )
        );
      }
    },
    [selectedProducts, setDiscountSet, limitToSelection, selectedDiscount, isGift]
  );

  const updateProductQuantity = useCallback(
    (itemId, quantity, selectedItems, setItems) => {
      setItems((prev) => {
        const newSelected =
          prev.discountData[selectedDiscount]?.products?.map((p) =>
            p.id === itemId ? { ...p, quantity: Number(quantity) } : p
          ) || [];

        if (isGift) {
          return updateDiscountProducts(
            prev,
            selectedDiscount,
            (discount) => ({
              ...discount,
              giftConfig: {
                ...discount.giftConfig,
                giftProduct: {
                  ...discount.giftConfig.giftProduct,
                  quantity: Number(quantity),
                },
              },
            })
          );
        }

        return updateDiscountProducts(
          prev,
          selectedDiscount,
          (discount) => ({
            ...discount,
            products: newSelected,
          })
        );
      });
    },
    [selectedDiscount, isGift]
  );

  const renderProductItem = (product) => {
    if (product.variants.length === 0) {
      const isSelected = selectedProducts.some((p) => p.id === product.id);
      return (
        <div
          key={product.id}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            marginBottom: "8px",
          }}
        >
          <Checkbox
            checked={isSelected}
            onChange={() => toggleProductSelection(product)}
          />
          <Avatar source={product.image} alt={product.title} />
          <Text variant="bodyMd" fontWeight="bold">
            {product.title}
          </Text>
          <span style={{ marginLeft: "auto" }}>${product.price}</span>
        </div>
      );
    }

    return (
      <div key={product.id} style={{ marginBottom: "1rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Avatar source={product.image} alt={product.title} />
          <Text variant="bodyMd" fontWeight="bold">
            {product.title}
          </Text>
        </div>

        <div style={{ marginLeft: "2rem", marginTop: "0.5rem" }}>
          {product.variants.map((variant) => {
            const isSelected = selectedProducts.some(
              (p) => p.id === variant.id
            );
            return (
              <div
                key={variant.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "4px",
                }}
              >
                <Checkbox
                  checked={isSelected}
                  onChange={() => toggleVariantSelection(variant, product)}
                />
                <Avatar
                  source={variant.image || product.image}
                  size="small"
                />
                <span>{variant.title}</span>
                <span style={{ marginLeft: "auto" }}>
                  ${variant.price}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={classNames}>
      <Button primary onClick={() => setActive(true)}>
        {ButtonText}
      </Button>

      {active && (
        <Modal
          open={active}
          onClose={() => setActive(false)}
          title={isGift ? "Select Gift Product" : "Add products"}
          primaryAction={{
            content: "Done",
            onAction: () => setActive(false),
          }}
          secondaryActions={[
            { content: "Cancel", onAction: () => setActive(false) },
          ]}
        >
          <Modal.Section>
            {products.map(renderProductItem)}
          </Modal.Section>
        </Modal>
      )}

      {modalVisible && (
        <Modal
          open={modalVisible}
          onClose={() => setModalVisible(false)}
          title="Selection Limit"
          primaryAction={{
            content: "Okay",
            onAction: () => setModalVisible(false),
          }}
        >
          <Modal.Section>
            <Text>
              You can only select up to {limitToSelection} products.
            </Text>
          </Modal.Section>
        </Modal>
      )}

      {selectedProducts.length > 0 && (
        <div className="mt-[20px]">
          <BlockStack gap="300">
            {selectedProducts.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between pb-[4px] discount-products"
              >
                <div className="flex items-center gap-[10px]">
                  <Avatar source={item.image} alt={item.title} />
                  <Text variant="bodyMd" fontWeight="bold">
                    {item.title}
                  </Text>
                </div>
                <TextField
                  label="Qty"
                  type="number"
                  min={1}
                  value={item.quantity.toString()}
                  onChange={(val) =>
                    updateProductQuantity(item.id, val, selectedProducts)
                  }
                  autoComplete="off"
                  labelHidden
                  style={{ width: "70px" }}
                  classNames="width-[70px]"
                />
              </div>
            ))}
          </BlockStack>
        </div>
      )}
    </div>
  );
}
