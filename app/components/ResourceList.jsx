import React, { useEffect, useState } from "react";
import { ResourceList, Thumbnail, Spinner } from "@shopify/polaris";

export default function ImageList({ shop, accessToken, onSelect }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchImages = async () => {
      try {
        const response = await fetch(
          `https://${shop}/admin/api/2024-04/files.json?limit=50`,
          {
            headers: {
              "X-Shopify-Access-Token": accessToken,
              "Content-Type": "application/json",
            },
          }
        );

        if (!response.ok) throw new Error("Failed to fetch files");

        const data = await response.json();
        const imageFiles = data.files
          .filter((file) => file.mime_type.startsWith("image/"))
          .map((file) => ({
            id: file.id,
            url: file.url,
            alt: file.alt || "",
          }));

        setImages(imageFiles);
      } catch (err) {
        console.error("Error fetching images:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchImages();
  }, [shop, accessToken]);

  const handleSelectImage = (image) => {
    if (onSelect) onSelect(image); // Pass selected image back to parent
  };

  if (loading) return <Spinner accessibilityLabel="Loading images" size="large" />;

  return (
    <ResourceList
      resourceName={{ singular: "image", plural: "images" }}
      items={images}
      renderItem={(item) => {
        const { id, url, alt } = item;
        return (
          <ResourceList.Item
            id={id}
            onClick={() => handleSelectImage(item)}
          >
            <Thumbnail source={url} alt={alt} size="medium" />
            <div>{alt || "No description"}</div>
          </ResourceList.Item>
        );
      }}
    />
  );
}
