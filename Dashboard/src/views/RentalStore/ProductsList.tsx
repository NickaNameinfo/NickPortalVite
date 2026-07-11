import React from "react";
import {
  Button,
  Image,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Textarea,
  useDisclosure,
} from "@nextui-org/react";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useUploadFileMutation } from "../../Service.mjs";
import { useGetStoresByIDQuery, useGetStoresProductByIDQuery } from "../Store/Service.mjs";
import {
  useCreateRentalCatalogItemMutation,
  useDeleteRentalCatalogItemMutation,
  useGetRentalProductsQuery,
  useLinkRentalProductMutation,
  useUnlinkRentalProductMutation,
  useUpdateRentalCatalogItemMutation,
} from "./Service.mjs";
import { parseStoredRequiredDocuments, type RentalDocumentKey } from "./rentalDocuments";
import { RentalRequiredDocumentsPicker } from "./RentalRequiredDocumentsPicker";

function CatalogPhotoThumb({ url, name }: { url?: string | null; name?: string }) {
  if (url) {
    return (
      <Image
        src={url}
        alt={name || "Item"}
        className="w-12 h-12 object-cover rounded-lg"
      />
    );
  }
  return (
    <div className="w-12 h-12 rounded-lg bg-violet-100 text-violet-700 text-xs flex items-center justify-center font-bold">
      No img
    </div>
  );
}

const RentalProductsList = () => {
  const storeId = getCookie("storeId");
  const { data, isLoading, refetch } = useGetRentalProductsQuery(storeId, { skip: !storeId });
  const { data: storeData } = useGetStoresByIDQuery(Number(storeId), { skip: !storeId });
  const { data: storeProducts } = useGetStoresProductByIDQuery(Number(storeId), { skip: !storeId });
  const [linkProduct, { isLoading: linking }] = useLinkRentalProductMutation();
  const [unlinkProduct, { isLoading: unlinking }] = useUnlinkRentalProductMutation();
  const [createCatalog, { isLoading: creating }] = useCreateRentalCatalogItemMutation();
  const [updateCatalog, { isLoading: updating }] = useUpdateRentalCatalogItemMutation();
  const [deleteCatalog] = useDeleteRentalCatalogItemMutation();
  const [uploadFile, { isLoading: uploading }] = useUploadFileMutation();

  const linkModal = useDisclosure();
  const catalogModal = useDisclosure();
  const editModal = useDisclosure();
  const editLinkedModal = useDisclosure();
  const [linkForm, setLinkForm] = React.useState<any>({});
  const [editLinkedForm, setEditLinkedForm] = React.useState<any>(null);
  const [catalogForm, setCatalogForm] = React.useState<any>({});
  const [editForm, setEditForm] = React.useState<any>(null);
  const [catalogPhoto, setCatalogPhoto] = React.useState<File | null>(null);
  const [editPhoto, setEditPhoto] = React.useState<File | null>(null);
  const [catalogPreview, setCatalogPreview] = React.useState<string | null>(null);
  const [editPreview, setEditPreview] = React.useState<string | null>(null);

  const uploadFolder =
    storeData?.data?.storename || storeData?.data?.storeName || String(storeId);

  const rentalProducts = data?.data?.products || [];
  const catalogItems = data?.data?.catalogItems || [];
  const allProducts = (storeProducts?.data || []).map((item: any) => item?.product ?? item);

  React.useEffect(() => {
    if (!catalogPhoto) {
      setCatalogPreview(null);
      return;
    }
    const url = URL.createObjectURL(catalogPhoto);
    setCatalogPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [catalogPhoto]);

  React.useEffect(() => {
    if (editPhoto) {
      const url = URL.createObjectURL(editPhoto);
      setEditPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    setEditPreview(editForm?.photoUrl || null);
  }, [editPhoto, editForm?.photoUrl]);

  const uploadImage = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("storeName", uploadFolder);
    const res = await uploadFile(fd).unwrap();
    if (!res?.success || !res?.fileUrl) {
      throw new Error(res?.message || "Image upload failed");
    }
    return res.fileUrl as string;
  };

  const submitLink = async () => {
    await linkProduct({
      storeId: Number(storeId),
      productId: Number(linkForm.productId),
      rentalPricePerHour: linkForm.rentalPricePerHour ? Number(linkForm.rentalPricePerHour) : null,
      rentalPricePerDay: linkForm.rentalPricePerDay ? Number(linkForm.rentalPricePerDay) : null,
      rentalQuantity: Math.max(1, Number(linkForm.rentalQuantity) || 1),
      rentalRequiredDocuments: linkForm.rentalRequiredDocuments || [],
      rentalOtherDocumentLabel: linkForm.rentalOtherDocumentLabel || "",
    }).unwrap();
    linkModal.onClose();
    setLinkForm({});
    refetch();
  };

  const submitEditLinked = async () => {
    if (!editLinkedForm?.productId) return;
    try {
      await linkProduct({
        storeId: Number(storeId),
        productId: Number(editLinkedForm.productId),
        rentalPricePerHour: editLinkedForm.rentalPricePerHour
          ? Number(editLinkedForm.rentalPricePerHour)
          : null,
        rentalPricePerDay: editLinkedForm.rentalPricePerDay
          ? Number(editLinkedForm.rentalPricePerDay)
          : null,
        rentalMinDurationHours: editLinkedForm.rentalMinDurationHours
          ? Number(editLinkedForm.rentalMinDurationHours)
          : 1,
        rentalMaxDurationDays: editLinkedForm.rentalMaxDurationDays
          ? Number(editLinkedForm.rentalMaxDurationDays)
          : 30,
        rentalQuantity: Math.max(1, Number(editLinkedForm.rentalQuantity) || 1),
        rentalRequiredDocuments: editLinkedForm.rentalRequiredDocuments || [],
        rentalOtherDocumentLabel: editLinkedForm.rentalOtherDocumentLabel || "",
      }).unwrap();
      editLinkedModal.onClose();
      setEditLinkedForm(null);
      refetch();
    } catch (e: any) {
      alert(e?.data?.message || e?.message || "Could not update rental prices");
    }
  };

  const openEditLinked = (product: any) => {
    setEditLinkedForm({
      productId: product.id,
      name: product.name,
      photo: product.photo,
      rentalPricePerHour: product.rentalPricePerHour ?? "",
      rentalPricePerDay: product.rentalPricePerDay ?? "",
      rentalMinDurationHours: product.rentalMinDurationHours ?? 1,
      rentalMaxDurationDays: product.rentalMaxDurationDays ?? 30,
      rentalQuantity: product.rentalQuantity ?? 1,
      rentalRequiredDocuments: parseStoredRequiredDocuments(product.rentalRequiredDocuments),
      rentalOtherDocumentLabel: product.rentalOtherDocumentLabel || "",
    });
    editLinkedModal.onOpen();
  };

  const submitCatalog = async () => {
    if (!catalogForm.name?.trim()) {
      alert("Name is required");
      return;
    }
    if (!catalogPhoto) {
      alert("Please select a product image before saving.");
      return;
    }
    try {
      const photoUrl = await uploadImage(catalogPhoto);
      await createCatalog({
        storeId: Number(storeId),
        name: catalogForm.name.trim(),
        description: catalogForm.description,
        photoUrl,
        pricePerHour: catalogForm.pricePerHour ? Number(catalogForm.pricePerHour) : null,
        pricePerDay: catalogForm.pricePerDay ? Number(catalogForm.pricePerDay) : null,
        rentalQuantity: Math.max(1, Number(catalogForm.rentalQuantity) || 1),
        rentalRequiredDocuments: catalogForm.rentalRequiredDocuments || [],
        rentalOtherDocumentLabel: catalogForm.rentalOtherDocumentLabel || "",
      }).unwrap();
      catalogModal.onClose();
      setCatalogForm({});
      setCatalogPhoto(null);
      refetch();
    } catch (e: any) {
      alert(e?.data?.message || e?.message || "Could not create rental item");
    }
  };

  const submitEdit = async () => {
    if (!editForm?.id) return;
    try {
      let photoUrl = editForm.photoUrl;
      if (editPhoto) {
        photoUrl = await uploadImage(editPhoto);
      }
      if (!photoUrl) {
        alert("Please add a product image.");
        return;
      }
      await updateCatalog({
        id: editForm.id,
        name: editForm.name,
        description: editForm.description,
        photoUrl,
        pricePerHour: editForm.pricePerHour ? Number(editForm.pricePerHour) : null,
        pricePerDay: editForm.pricePerDay ? Number(editForm.pricePerDay) : null,
        rentalQuantity: Math.max(1, Number(editForm.rentalQuantity) || 1),
        rentalRequiredDocuments: editForm.rentalRequiredDocuments || [],
        rentalOtherDocumentLabel: editForm.rentalOtherDocumentLabel || "",
      }).unwrap();
      editModal.onClose();
      setEditForm(null);
      setEditPhoto(null);
      refetch();
    } catch (e: any) {
      alert(e?.data?.message || e?.message || "Could not update rental item");
    }
  };

  const openEdit = (item: any) => {
    setEditForm({
      id: item.id,
      name: item.name,
      description: item.description || "",
      photoUrl: item.photoUrl || null,
      pricePerHour: item.pricePerHour ?? "",
      pricePerDay: item.pricePerDay ?? "",
      rentalQuantity: item.rentalQuantity ?? 1,
      rentalRequiredDocuments: parseStoredRequiredDocuments(item.rentalRequiredDocuments),
      rentalOtherDocumentLabel: item.rentalOtherDocumentLabel || "",
    });
    setEditPhoto(null);
    editModal.onOpen();
  };

  if (!storeId) return <p className="p-4">Store ID required</p>;

  const busy = creating || updating || uploading;

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Rental Products</h1>
        <div className="flex gap-2">
          <Button color="primary" variant="flat" onPress={linkModal.onOpen}>
            Link existing product
          </Button>
          <Button color="primary" onPress={catalogModal.onOpen}>
            Add rental-only item
          </Button>
        </div>
      </div>

      <h2 className="font-semibold mb-2">Linked store products</h2>
      <p className="text-sm text-gray-500 mb-2">
        Uses the product photo from your store catalog automatically.
      </p>
      <Table aria-label="Rental products" isStriped>
        <TableHeader>
          <TableColumn>Photo</TableColumn>
          <TableColumn>Name</TableColumn>
          <TableColumn>Hourly</TableColumn>
          <TableColumn>Daily</TableColumn>
          <TableColumn>Qty</TableColumn>
          <TableColumn>Actions</TableColumn>
        </TableHeader>
        <TableBody emptyContent={isLoading ? "Loading..." : "No linked products"}>
          {rentalProducts.map((p: any) => (
            <TableRow key={p.id}>
              <TableCell>
                <CatalogPhotoThumb url={p.photo} name={p.name} />
              </TableCell>
              <TableCell>{p.name}</TableCell>
              <TableCell>{p.rentalPricePerHour ? `₹${p.rentalPricePerHour}` : "—"}</TableCell>
              <TableCell>{p.rentalPricePerDay ? `₹${p.rentalPricePerDay}` : "—"}</TableCell>
              <TableCell>{p.rentalQuantity ?? 1}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button size="sm" variant="flat" onPress={() => openEditLinked(p)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    color="danger"
                    variant="light"
                    isLoading={unlinking}
                    onPress={async () => {
                      if (!window.confirm(`Remove "${p.name}" from rental catalog?`)) return;
                      await unlinkProduct({
                        storeId: Number(storeId),
                        productId: Number(p.id),
                      }).unwrap();
                      refetch();
                    }}
                  >
                    Unlink
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <h2 className="font-semibold mt-6 mb-2">Rental-only catalog</h2>
      <Table aria-label="Catalog items" isStriped>
        <TableHeader>
          <TableColumn>Photo</TableColumn>
          <TableColumn>Name</TableColumn>
          <TableColumn>Hourly</TableColumn>
          <TableColumn>Daily</TableColumn>
          <TableColumn>Qty</TableColumn>
          <TableColumn>Actions</TableColumn>
        </TableHeader>
        <TableBody emptyContent="No catalog items">
          {catalogItems
            .filter((c: any) => c.status !== "inactive")
            .map((c: any) => (
              <TableRow key={c.id}>
                <TableCell>
                  <CatalogPhotoThumb url={c.photoUrl} name={c.name} />
                </TableCell>
                <TableCell>{c.name}</TableCell>
                <TableCell>{c.pricePerHour ? `₹${c.pricePerHour}` : "—"}</TableCell>
                <TableCell>{c.pricePerDay ? `₹${c.pricePerDay}` : "—"}</TableCell>
                <TableCell>{c.rentalQuantity ?? 1}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button size="sm" variant="flat" onPress={() => openEdit(c)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      color="danger"
                      variant="light"
                      onPress={async () => {
                        await deleteCatalog(c.id).unwrap();
                        refetch();
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>

      <Modal isOpen={linkModal.isOpen} onClose={linkModal.onClose}>
        <ModalContent>
          <ModalHeader>Link product for rental</ModalHeader>
          <ModalBody className="gap-3">
            <Select
              label="Product"
              selectedKeys={linkForm.productId ? [String(linkForm.productId)] : []}
              onChange={(e) => setLinkForm((f: any) => ({ ...f, productId: e.target.value }))}
            >
              {allProducts.map((p: any) => (
                <SelectItem key={String(p.id)}>{p.name}</SelectItem>
              ))}
            </Select>
            <Input
              label="Price per hour (₹)"
              value={linkForm.rentalPricePerHour || ""}
              onValueChange={(v) => setLinkForm((f: any) => ({ ...f, rentalPricePerHour: v }))}
            />
            <Input
              label="Price per day (₹)"
              value={linkForm.rentalPricePerDay || ""}
              onValueChange={(v) => setLinkForm((f: any) => ({ ...f, rentalPricePerDay: v }))}
            />
            <Input
              type="number"
              label="Units available to rent"
              min={1}
              value={String(linkForm.rentalQuantity ?? 1)}
              onValueChange={(v) => setLinkForm((f: any) => ({ ...f, rentalQuantity: v }))}
            />
            <RentalRequiredDocumentsPicker
              value={(linkForm.rentalRequiredDocuments || []) as RentalDocumentKey[]}
              onChange={(rentalRequiredDocuments) =>
                setLinkForm((f: any) => ({ ...f, rentalRequiredDocuments }))
              }
              otherDocumentLabel={linkForm.rentalOtherDocumentLabel || ""}
              onOtherDocumentLabelChange={(rentalOtherDocumentLabel) =>
                setLinkForm((f: any) => ({ ...f, rentalOtherDocumentLabel }))
              }
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={linkModal.onClose}>
              Cancel
            </Button>
            <Button color="primary" isLoading={linking} onPress={submitLink}>
              Link
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={catalogModal.isOpen} onClose={catalogModal.onClose} size="lg">
        <ModalContent>
          <ModalHeader>Add rental-only item</ModalHeader>
          <ModalBody className="gap-3">
            <Input
              label="Name"
              value={catalogForm.name || ""}
              onValueChange={(v) => setCatalogForm((f: any) => ({ ...f, name: v }))}
            />
            <Textarea
              label="Description"
              value={catalogForm.description || ""}
              onValueChange={(v) => setCatalogForm((f: any) => ({ ...f, description: v }))}
            />
            <div>
              <p className="text-sm font-medium mb-2">Product image (required)</p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="text-sm w-full"
                onChange={(e) => setCatalogPhoto(e.target.files?.[0] || null)}
              />
              {catalogPreview && (
                <img
                  src={catalogPreview}
                  alt="Preview"
                  className="mt-2 w-full max-h-40 object-contain rounded-lg border"
                />
              )}
            </div>
            <Input
              label="Price per hour (₹)"
              value={catalogForm.pricePerHour || ""}
              onValueChange={(v) => setCatalogForm((f: any) => ({ ...f, pricePerHour: v }))}
            />
            <Input
              label="Price per day (₹)"
              value={catalogForm.pricePerDay || ""}
              onValueChange={(v) => setCatalogForm((f: any) => ({ ...f, pricePerDay: v }))}
            />
            <Input
              type="number"
              label="Units available to rent"
              min={1}
              value={String(catalogForm.rentalQuantity ?? 1)}
              onValueChange={(v) => setCatalogForm((f: any) => ({ ...f, rentalQuantity: v }))}
            />
            <RentalRequiredDocumentsPicker
              value={(catalogForm.rentalRequiredDocuments || []) as RentalDocumentKey[]}
              onChange={(rentalRequiredDocuments) =>
                setCatalogForm((f: any) => ({ ...f, rentalRequiredDocuments }))
              }
              otherDocumentLabel={catalogForm.rentalOtherDocumentLabel || ""}
              onOtherDocumentLabelChange={(rentalOtherDocumentLabel) =>
                setCatalogForm((f: any) => ({ ...f, rentalOtherDocumentLabel }))
              }
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={catalogModal.onClose}>
              Cancel
            </Button>
            <Button color="primary" isLoading={busy} onPress={submitCatalog}>
              Create
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={editLinkedModal.isOpen} onClose={editLinkedModal.onClose}>
        <ModalContent>
          <ModalHeader>Edit linked product</ModalHeader>
          <ModalBody className="gap-3">
            {editLinkedForm && (
              <>
                <div className="flex items-center gap-3">
                  <CatalogPhotoThumb url={editLinkedForm.photo} name={editLinkedForm.name} />
                  <div>
                    <p className="font-semibold m-0">{editLinkedForm.name}</p>
                    <p className="text-xs text-gray-500 m-0 mt-1">
                      Photo comes from your store product catalog.
                    </p>
                  </div>
                </div>
                <Input
                  label="Price per hour (₹)"
                  value={String(editLinkedForm.rentalPricePerHour ?? "")}
                  onValueChange={(v) =>
                    setEditLinkedForm((f: any) => ({ ...f, rentalPricePerHour: v }))
                  }
                />
                <Input
                  label="Price per day (₹)"
                  value={String(editLinkedForm.rentalPricePerDay ?? "")}
                  onValueChange={(v) =>
                    setEditLinkedForm((f: any) => ({ ...f, rentalPricePerDay: v }))
                  }
                />
                <Input
                  label="Minimum duration (hours)"
                  type="number"
                  value={String(editLinkedForm.rentalMinDurationHours ?? 1)}
                  onValueChange={(v) =>
                    setEditLinkedForm((f: any) => ({ ...f, rentalMinDurationHours: v }))
                  }
                />
                <Input
                  label="Maximum duration (days)"
                  type="number"
                  value={String(editLinkedForm.rentalMaxDurationDays ?? 30)}
                  onValueChange={(v) =>
                    setEditLinkedForm((f: any) => ({ ...f, rentalMaxDurationDays: v }))
                  }
                />
                <Input
                  label="Units available to rent"
                  type="number"
                  min={1}
                  value={String(editLinkedForm.rentalQuantity ?? 1)}
                  onValueChange={(v) =>
                    setEditLinkedForm((f: any) => ({ ...f, rentalQuantity: v }))
                  }
                />
                <RentalRequiredDocumentsPicker
                  value={(editLinkedForm.rentalRequiredDocuments || []) as RentalDocumentKey[]}
                  onChange={(rentalRequiredDocuments) =>
                    setEditLinkedForm((f: any) => ({ ...f, rentalRequiredDocuments }))
                  }
                  otherDocumentLabel={editLinkedForm.rentalOtherDocumentLabel || ""}
                  onOtherDocumentLabelChange={(rentalOtherDocumentLabel) =>
                    setEditLinkedForm((f: any) => ({ ...f, rentalOtherDocumentLabel }))
                  }
                />
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={editLinkedModal.onClose}>
              Cancel
            </Button>
            <Button color="primary" isLoading={linking} onPress={submitEditLinked}>
              Save
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={editModal.isOpen} onClose={editModal.onClose} size="lg">
        <ModalContent>
          <ModalHeader>Edit rental item</ModalHeader>
          <ModalBody className="gap-3">
            {editForm && (
              <>
                <Input
                  label="Name"
                  value={editForm.name || ""}
                  onValueChange={(v) => setEditForm((f: any) => ({ ...f, name: v }))}
                />
                <Textarea
                  label="Description"
                  value={editForm.description || ""}
                  onValueChange={(v) => setEditForm((f: any) => ({ ...f, description: v }))}
                />
                <div>
                  <p className="text-sm font-medium mb-2">Product image</p>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="text-sm w-full"
                    onChange={(e) => setEditPhoto(e.target.files?.[0] || null)}
                  />
                  {editPreview && (
                    <img
                      src={editPreview}
                      alt="Preview"
                      className="mt-2 w-full max-h-40 object-contain rounded-lg border"
                    />
                  )}
                </div>
                <Input
                  label="Price per hour (₹)"
                  value={String(editForm.pricePerHour ?? "")}
                  onValueChange={(v) => setEditForm((f: any) => ({ ...f, pricePerHour: v }))}
                />
                <Input
                  label="Price per day (₹)"
                  value={String(editForm.pricePerDay ?? "")}
                  onValueChange={(v) => setEditForm((f: any) => ({ ...f, pricePerDay: v }))}
                />
                <Input
                  type="number"
                  label="Units available to rent"
                  min={1}
                  value={String(editForm.rentalQuantity ?? 1)}
                  onValueChange={(v) => setEditForm((f: any) => ({ ...f, rentalQuantity: v }))}
                />
                <RentalRequiredDocumentsPicker
                  value={(editForm.rentalRequiredDocuments || []) as RentalDocumentKey[]}
                  onChange={(rentalRequiredDocuments) =>
                    setEditForm((f: any) => ({ ...f, rentalRequiredDocuments }))
                  }
                  otherDocumentLabel={editForm.rentalOtherDocumentLabel || ""}
                  onOtherDocumentLabelChange={(rentalOtherDocumentLabel) =>
                    setEditForm((f: any) => ({ ...f, rentalOtherDocumentLabel }))
                  }
                />
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={editModal.onClose}>
              Cancel
            </Button>
            <Button color="primary" isLoading={busy} onPress={submitEdit}>
              Save
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default RentalProductsList;
