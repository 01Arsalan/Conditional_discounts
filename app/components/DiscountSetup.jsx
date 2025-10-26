import ProductSelector from "./ProductSelector";
import SliderToggle from "../components/toggler.jsx";
import { useState, useEffect } from "react";
import { useFetcher } from "@remix-run/react";
import { Button, TextField } from "@shopify/polaris";

const DiscountSetup = ({ products, selectedDiscount, discountSet, setDiscountSet }) => {
  const fetcher = useFetcher();

  useEffect(() => {
    if (!fetcher.data) return;

    const returned = fetcher.data.data.discount;
    if (!returned || typeof returned !== "object") {
      console.warn("Unexpected action response shape, skippings update:", fetcher.data);
      return;
    }

    setDiscountSet((prev) => {
      const updatedDiscounts = prev.discountData.map((discount, i) =>
        i === selectedDiscount ? { ...discount, ...returned } : discount
      );
      return { ...prev, discountData: updatedDiscounts };
    });
  }, [fetcher.data]);

  const [isConditionalProductsModal, setIsConditionalProductsModal] = useState(false);
  const [isGiftProductModal, setIsGiftProductModal] = useState(false);

  // ✅ Safe access to discount config
  const currentDiscount = discountSet.discountData[selectedDiscount] || {};

  const discountTitle = currentDiscount.discountTitle || `Discount ${parseInt(selectedDiscount) + 1}`;
  const discountPercentage = currentDiscount.discountPercentage || 0;
  const limitToQuantity = currentDiscount.limitToQuantity || false;
  const enableBundling = currentDiscount.bundleConfig?.enableBundling || false;
  const bundleTitle = currentDiscount.bundleConfig?.title || "";
  const enablePageDiscount = currentDiscount.pageConfig?.enablePageDiscount || false;
  const pageAttribute = currentDiscount.pageConfig?.pageAttribute || "";
  const enableGiftProduct = currentDiscount.giftConfig?.enableGiftProduct || false;
  const giftDiscount = currentDiscount.giftConfig?.giftDiscount || 0;
  const priority = currentDiscount.priority || 1;
  const enableDiscount = currentDiscount.enableDiscount || false;


  const handleSave = () => {

    const ruleToSave = {
      discountTitle: currentDiscount.discountTitle || "",
      products: currentDiscount.products || [],
      discountPercentage: currentDiscount.discountPercentage ?? null,
      limitToQuantity: currentDiscount.limitToQuantity ?? null,
      bundleConfig: {
        enableBundling: currentDiscount.bundleConfig?.enableBundling ?? false,
        title: currentDiscount.bundleConfig?.title || "",
        id: currentDiscount.bundleConfig?.id || null,
      },
      pageConfig: currentDiscount.pageConfig || {},
      giftConfig: {
        enableGiftProduct: currentDiscount.giftConfig?.enableGiftProduct ?? false,
        giftDiscount: currentDiscount.giftConfig?.giftDiscount ?? 0,
        giftProduct: currentDiscount.giftConfig?.giftProduct || null,
      },
      priority: currentDiscount.priority || 1,
      enableDiscount: currentDiscount.enableDiscount || false,
    };

    const setup = {
      transformerSetup: "false",
      discountSetup: "true",
    };

    fetcher.submit(
      {
        discountIndex: selectedDiscount,
        discountRule: JSON.stringify({ ruleToSave, setup }),
        discountSetId: discountSet.id || null,
      },
      { method: "post" }
    );
  };

  return (
    <div className="discount-setup p-[12px] flex flex-col h-full">

      <div className="flex gap-[12px] justify-between items-center bg-[#f1f1f1] p-[10px] rounded-[4px]">
        <div className="flex items-center justify-center gap-[10px] ">
          <p className="text-[14px]">Discount Title </p>
          {/* Title */}
          <TextField
            type="text"
            value={discountTitle}
            onChange={(value) => {
              setDiscountSet((prev) => ({
                ...prev,
                discountData: prev.discountData.map((discount, i) =>
                  i === selectedDiscount ? { ...discount, discountTitle: value } : discount
                ),
              }));
            }}
            autoComplete="off"
          />
        </div>
        {/* Enable Discount */}
        <div className="flex items-center justify-center gap-[10px] ">
          <p className="text-[14px] font-[700]">Enable Discount </p>
          <SliderToggle
            value={enableDiscount}
            onChange={(value) => {
              setDiscountSet((prev) => ({
                ...prev,
                discountData: prev.discountData.map((discount, i) =>
                  i === selectedDiscount ? { ...discount, enableDiscount: value } : discount
                ),
              }));
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-[66%_1fr] gap-[12px] mt-[12px] mb-[12px]">
        {/* Products */}
        <ProductSelector
          products={products}
          active={isConditionalProductsModal}
          setActive={setIsConditionalProductsModal}
          setDiscountSet={setDiscountSet}
          discountSet={discountSet}
          selectedDiscount={selectedDiscount}
          ButtonText="Select Products"
          limitToSelection={5}
          isGift={false}
          classNames="bg-[#f1f1f1] p-[10px] rounded-[4px]"
        />
        <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px]">
          {/* Discount % */}
          <TextField
            label="Enter Discount Percentage (%)"
            type="number"
            value={discountPercentage}
            onChange={(value) => {
              setDiscountSet((prev) => ({
                ...prev,
                discountData: prev.discountData.map((discount, i) =>
                  i === selectedDiscount
                    ? {
                      ...discount,
                      discountPercentage:
                        value === "" ? null : Math.min(Math.max(parseInt(value, 10), 0), 100),
                    }
                    : discount
                ),
              }));
            }}
            autoComplete="off"
            inputMode="numeric"
          />
          {/* Priority */}
          <TextField
            label="Enter Discount Priority (1-5)"
            type="number"
            value={priority}
            onChange={(value) => {
              setDiscountSet((prev) => ({
                ...prev,
                discountData: prev.discountData.map((discount, i) =>
                  i === selectedDiscount
                    ? {
                      ...discount,
                      priority:
                        value === "" ? null : Math.min(Math.max(parseInt(value, 10), 1), 5),
                    }
                    : discount
                ),
              }));
            }}
            autoComplete="off"
            inputMode="numeric"
          />
          <div className="flex">
            <p className="text-[14px]">Limit to required quantity only </p>
            {/* Limit to Quantity */}
            <SliderToggle
              value={limitToQuantity}
              onChange={(value) => {
                setDiscountSet((prev) => ({
                  ...prev,
                  discountData: prev.discountData.map((discount, i) =>
                    i === selectedDiscount ? { ...discount, limitToQuantity: value } : discount
                  ),
                }));
              }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px]">
        {/* Bundling */}
        <SliderToggle
          label="Enable bundling for discounted products"
          value={enableBundling}
          onChange={(value) => {
            setDiscountSet((prev) => ({
              ...prev,
              discountData: prev.discountData.map((discount, i) =>
                i === selectedDiscount
                  ? {
                    ...discount,
                    bundleConfig: { ...discount.bundleConfig, enableBundling: value },
                  }
                  : discount
              ),
            }));
          }}
        />
        <div className="flex items-center gap-[10px]">
          <p>Bundle Title</p>
          {enableBundling && (
            <div className="flex-1">
              <TextField
                type="text"
                value={bundleTitle}
                onChange={(value) => {
                  setDiscountSet((prev) => ({
                    ...prev,
                    discountData: prev.discountData.map((discount, i) =>
                      i === selectedDiscount
                        ? { ...discount, bundleConfig: { ...discount.bundleConfig, title: value } }
                        : discount
                    ),
                  }));
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px] mt-[12px]">
        {/* Page Discount */}
        <SliderToggle
          label="Enable Page Based Discount"
          value={enablePageDiscount}
          onChange={(value) => {
            setDiscountSet((prev) => ({
              ...prev,
              discountData: prev.discountData.map((discount, i) =>
                i === selectedDiscount
                  ? { ...discount, pageConfig: { ...discount.pageConfig, enablePageDiscount: value } }
                  : discount
              ),
            }));
          }}
        />
        <div className="flex items-center gap-[10px]">
          <p>Enter Source Page attribute value</p>
          {enablePageDiscount && (
            <div className="flex-1">
              <TextField
                label=""
                type="text"
                value={pageAttribute}
                onChange={(value) => {
                  setDiscountSet((prev) => ({
                    ...prev,
                    discountData: prev.discountData.map((discount, i) =>
                      i === selectedDiscount
                        ? { ...discount, pageConfig: { ...discount.pageConfig, pageAttribute: value } }
                        : discount
                    ),
                  }));
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px] mt-[12px]">
        {/* Gift Product */}
        <SliderToggle
          label="Enable Gift Product"
          value={enableGiftProduct}
          onChange={(value) => {
            setDiscountSet((prev) => ({
              ...prev,
              discountData: prev.discountData.map((discount, i) =>
                i === selectedDiscount
                  ? {
                    ...discount,
                    giftConfig: {
                      ...discount.giftConfig,
                      enableGiftProduct: value,
                    },
                  }
                  : discount
              ),
            }));
          }}
        />
      </div>
      {enableGiftProduct && (
        <div className="grid grid-cols-[66%_1fr] gap-[12px] rounded-[4px] mt-[5px]">
          <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px] ">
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
          <div className="flex flex-col gap-[12px] bg-[#f1f1f1] p-[10px] rounded-[4px] ">
            <div className="flex flex-col gap-[10px]">
              <p className="">Enter Discount for Gift Product </p>
              <TextField
                type="number"
                value={giftDiscount}
                onChange={(value) => {
                  setDiscountSet((prev) => ({
                    ...prev,
                    discountData: prev.discountData.map((discount, i) =>
                      i === selectedDiscount
                        ? {
                          ...discount,
                          giftConfig: {
                            ...discount.giftConfig,
                            giftDiscount:
                              value === "" ? null : Math.min(Math.max(parseInt(value, 10), 0), 100),
                          },
                        }
                        : discount
                    ),
                  }));
                }}
                autoComplete="off"
                inputMode="numeric"
              />
            </div>
          </div>
        </div>
      )}

      {/* Save Button */}
      <div className="mt-[20px]">
        <Button primary onClick={handleSave}>
          Save Selection
        </Button>
      </div>
    </div >
  );
};

export default DiscountSetup;
