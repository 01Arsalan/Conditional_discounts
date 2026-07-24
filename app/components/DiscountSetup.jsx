import ProductSelector from "./ProductSelector";
import SliderToggle from "./toggler";
import { useState, useEffect, useCallback } from "react";
import { useFetcher } from "@remix-run/react";
import { Button, TextField } from "@shopify/polaris";
import { clampDiscount, clampPriority } from "../helpers/discount";
import { PRODUCT_SELECTION_LIMIT } from "../constants/discounts";

function updateDiscount(discountSet, selectedDiscount, updater) {
  return {
    ...discountSet,
    discountData: discountSet.discountData.map((discount, i) =>
      i === selectedDiscount ? updater(discount) : discount
    ),
  };
}

const DiscountSetup = ({
  products,
  selectedDiscount,
  discountSet,
  setDiscountSet,
}) => {
  const fetcher = useFetcher();

  useEffect(() => {
    if (!fetcher.data?.data?.discount) return;
    const returned = fetcher.data.data.discount;
    if (!returned || typeof returned !== "object") return;

    setDiscountSet((prev) =>
      updateDiscount(prev, selectedDiscount, (discount) => ({
        ...discount,
        ...returned,
      }))
    );
  }, [fetcher.data, selectedDiscount, setDiscountSet]);

  const [isConditionalProductsModal, setIsConditionalProductsModal] =
    useState(false);
  const [isGiftProductModal, setIsGiftProductModal] = useState(false);

  const currentDiscount = discountSet.discountData[selectedDiscount] || {};

  const discountTitle =
    currentDiscount.discountTitle ||
    `Discount ${parseInt(selectedDiscount) + 1}`;
  const discountPercentage = currentDiscount.discountPercentage || 0;
  const limitToQuantity = currentDiscount.limitToQuantity || false;
  const enableBundling =
    currentDiscount.bundleConfig?.enableBundling || false;
  const bundleTitle = currentDiscount.bundleConfig?.title || "";
  const enablePageDiscount =
    currentDiscount.pageConfig?.enablePageDiscount || false;
  const pageAttribute = currentDiscount.pageConfig?.pageAttribute || "";
  const enableGiftProduct =
    currentDiscount.giftConfig?.enableGiftProduct || false;
  const giftDiscount = currentDiscount.giftConfig?.giftDiscount || 0;
  const priority = currentDiscount.priority || 1;
  const enableDiscount = currentDiscount.enableDiscount || false;

  const handleFieldChange = useCallback(
    (fieldPath, value) => {
      setDiscountSet((prev) =>
        updateDiscount(prev, selectedDiscount, (discount) => {
          if (fieldPath.length === 1) {
            return { ...discount, [fieldPath[0]]: value };
          }
          const [first, ...rest] = fieldPath;
          return {
            ...discount,
            [first]: {
              ...discount[first],
              [rest[0]]: value,
            },
          };
        })
      );
    },
    [selectedDiscount, setDiscountSet]
  );

  const handleSave = () => {
    const ruleToSave = {
      discountTitle: currentDiscount.discountTitle || "",
      products: currentDiscount.products || [],
      discountPercentage: currentDiscount.discountPercentage ?? null,
      limitToQuantity: currentDiscount.limitToQuantity ?? null,
      bundleConfig: {
        enableBundling:
          currentDiscount.bundleConfig?.enableBundling ?? false,
        title: currentDiscount.bundleConfig?.title || "",
        id: currentDiscount.bundleConfig?.id || null,
      },
      pageConfig: currentDiscount.pageConfig || {},
      giftConfig: {
        enableGiftProduct:
          currentDiscount.giftConfig?.enableGiftProduct ?? false,
        giftDiscount: currentDiscount.giftConfig?.giftDiscount ?? 0,
        giftProduct: currentDiscount.giftConfig?.giftProduct || null,
      },
      priority: currentDiscount.priority || 1,
      enableDiscount: currentDiscount.enableDiscount || false,
    };

    fetcher.submit(
      {
        discountIndex: selectedDiscount,
        discountRule: JSON.stringify({
          ruleToSave,
          setup: { transformerSetup: "false", discountSetup: "true" },
        }),
        discountSetId: discountSet.id || null,
      },
      { method: "post" }
    );
  };

  return (
    <div className="discount-setup p-[12px] flex flex-col h-full">
      <div className="flex gap-[12px] justify-between items-center bg-[#f1f1f1] p-[10px] rounded-[4px]">
        <div className="flex items-center justify-center gap-[10px]">
          <p className="text-[14px]">Discount Title</p>
          <TextField
            type="text"
            value={discountTitle}
            onChange={(value) =>
              handleFieldChange(["discountTitle"], value)
            }
            autoComplete="off"
          />
        </div>
        <div className="flex items-center justify-center gap-[10px]">
          <p className="text-[14px] font-[700]">Enable Discount</p>
          <SliderToggle
            value={enableDiscount}
            onChange={(value) =>
              handleFieldChange(["enableDiscount"], value)
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-[66%_1fr] gap-[12px] mt-[12px] mb-[12px]">
        <ProductSelector
          products={products}
          active={isConditionalProductsModal}
          setActive={setIsConditionalProductsModal}
          setDiscountSet={setDiscountSet}
          discountSet={discountSet}
          selectedDiscount={selectedDiscount}
          ButtonText="Select Products"
          limitToSelection={PRODUCT_SELECTION_LIMIT}
          isGift={false}
          classNames="bg-[#f1f1f1] p-[10px] rounded-[4px]"
        />
        <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px]">
          <TextField
            label="Enter Discount Percentage (%)"
            type="number"
            value={discountPercentage}
            onChange={(value) => {
              const clamped = clampDiscount(value);
              setDiscountSet((prev) =>
                updateDiscount(prev, selectedDiscount, (discount) => ({
                  ...discount,
                  discountPercentage:
                    clamped === ""
                      ? null
                      : parseInt(clamped, 10),
                }))
              );
            }}
            autoComplete="off"
            inputMode="numeric"
          />
          <TextField
            label="Enter Discount Priority (1-5)"
            type="number"
            value={priority}
            onChange={(value) => {
              const clamped = clampPriority(value);
              setDiscountSet((prev) =>
                updateDiscount(prev, selectedDiscount, (discount) => ({
                  ...discount,
                  priority:
                    clamped === ""
                      ? null
                      : parseInt(clamped, 10),
                }))
              );
            }}
            autoComplete="off"
            inputMode="numeric"
          />
          <div className="flex">
            <p className="text-[14px]">
              Limit to required quantity only
            </p>
            <SliderToggle
              value={limitToQuantity}
              onChange={(value) =>
                handleFieldChange(["limitToQuantity"], value)
              }
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px]">
        <SliderToggle
          label="Enable bundling for discounted products"
          value={enableBundling}
          onChange={(value) =>
            handleFieldChange(["bundleConfig", "enableBundling"], value)
          }
        />
        <div className="flex items-center gap-[10px]">
          <p>Bundle Title</p>
          {enableBundling && (
            <div className="flex-1">
              <TextField
                type="text"
                value={bundleTitle}
                onChange={(value) =>
                  handleFieldChange(["bundleConfig", "title"], value)
                }
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px] mt-[12px]">
        <SliderToggle
          label="Enable Page Based Discount"
          value={enablePageDiscount}
          onChange={(value) =>
            handleFieldChange(["pageConfig", "enablePageDiscount"], value)
          }
        />
        <div className="flex items-center gap-[10px]">
          <p>Enter Source Page attribute value</p>
          {enablePageDiscount && (
            <div className="flex-1">
              <TextField
                label=""
                type="text"
                value={pageAttribute}
                onChange={(value) =>
                  handleFieldChange(["pageConfig", "pageAttribute"], value)
                }
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px] mt-[12px]">
        <SliderToggle
          label="Enable Gift Product"
          value={enableGiftProduct}
          onChange={(value) =>
            handleFieldChange(["giftConfig", "enableGiftProduct"], value)
          }
        />
      </div>
      {enableGiftProduct && (
        <div className="grid grid-cols-[66%_1fr] gap-[12px] rounded-[4px] mt-[5px]">
          <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px]">
            <ProductSelector
              products={products}
              active={isGiftProductModal}
              setActive={setIsGiftProductModal}
              setDiscountSet={setDiscountSet}
              discountSet={discountSet}
              selectedDiscount={selectedDiscount}
              ButtonText="Select Gift Product"
              limitToSelection={1}
              isGift={true}
            />
          </div>
          <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px]">
            <div className="flex flex-col gap-[10px]">
              <p>Enter Discount for Gift Product</p>
              <TextField
                type="number"
                value={giftDiscount}
                onChange={(value) => {
                  const clamped = clampDiscount(value);
                  setDiscountSet((prev) =>
                    updateDiscount(
                      prev,
                      selectedDiscount,
                      (discount) => ({
                        ...discount,
                        giftConfig: {
                          ...discount.giftConfig,
                          giftDiscount:
                            clamped === ""
                              ? null
                              : parseInt(clamped, 10),
                        },
                      })
                    )
                  );
                }}
                autoComplete="off"
                inputMode="numeric"
              />
            </div>
          </div>
        </div>
      )}

      <div className="mt-[20px]">
        <Button primary onClick={handleSave}>
          Save Selection
        </Button>
      </div>
    </div>
  );
};

export default DiscountSetup;
