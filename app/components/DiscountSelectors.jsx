const DiscountSelectors = ({
  classNames,
  selectorCount = 1,
  selectedDiscount,
  setSelectedDiscount,
  isPlus,
}) => {
  const setDiscount = (index) => {
    if (!isPlus && index !== 0) return;
    setSelectedDiscount(index);
  };

  return (
    <div className={`discounts ${classNames}`}>
      {[...Array(selectorCount)].map((_, index) => (
        <div
          onClick={() => setDiscount(index)}
          key={index}
          className={`discount ${
            index === selectedDiscount ? "selected " : ""
          } ${!isPlus && index !== 0 ? "disabled" : ""}`}
        >
          <h3 className="ds-text">Discount {index + 1}</h3>
        </div>
      ))}
    </div>
  );
};

export default DiscountSelectors;
