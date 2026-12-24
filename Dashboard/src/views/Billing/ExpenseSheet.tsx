import React from "react";
import {
  Button,
  Card,
  CardBody,
  Chip,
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
} from "@nextui-org/react";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import { useNavigate } from "react-router-dom";
import {
  useAddStoreExpenseMutation,
  useDeleteStoreExpenseMutation,
  useGetStoreExpensesQuery,
  useUpdateStoreExpenseMutation,
} from "./Service.mjs";

const CATEGORIES = [
  "Rent",
  "Salary",
  "Electricity",
  "Water",
  "Internet",
  "Transport",
  "Supplies",
  "Maintenance",
  "Marketing",
  "Food",
  "Other",
];

const PAYMENT_METHODS = ["Cash", "Online", "UPI"];

const CATEGORY_COLORS: Record<string, "primary" | "secondary" | "warning" | "success" | "danger" | "default"> = {
  Rent: "primary",
  Salary: "secondary",
  Electricity: "warning",
  Water: "primary",
  Internet: "secondary",
  Transport: "warning",
  Supplies: "success",
  Maintenance: "danger",
  Marketing: "primary",
  Food: "warning",
  Other: "default",
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function emptyForm() {
  return {
    expenseDate: todayIso(),
    category: "Other",
    title: "",
    amount: "",
    paymentMethod: "Cash",
    note: "",
  };
}

function formatMoney(value: number) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  if (!value) return "—";
  const d = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function mutationError(err: any, fallback: string) {
  return (
    err?.data?.errors?.[0] ||
    err?.data?.message ||
    err?.data?.msg ||
    fallback
  );
}

const ExpenseSheet = () => {
  const storeId = getCookie("storeId");
  const navigate = useNavigate();
  const { data, isLoading, refetch } = useGetStoreExpensesQuery(Number(storeId), {
    skip: !storeId,
  });
  const [addExpense, { isLoading: adding }] = useAddStoreExpenseMutation();
  const [updateExpense, { isLoading: updating }] = useUpdateStoreExpenseMutation();
  const [deleteExpense, { isLoading: deleting }] = useDeleteStoreExpenseMutation();

  const [form, setForm] = React.useState(emptyForm);
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [editing, setEditing] = React.useState<any>(null);
  const [editForm, setEditForm] = React.useState(emptyForm);

  const expenses = data?.data || [];

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return expenses.filter((row: any) => {
      if (categoryFilter !== "all" && row.category !== categoryFilter) return false;
      if (!query) return true;
      return [row.title, row.note, row.category, row.paymentMethod]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [expenses, search, categoryFilter]);

  const totals = React.useMemo(() => {
    const monthKey = todayIso().slice(0, 7);
    return {
      all: expenses.reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0),
      shown: filtered.reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0),
      month: expenses
        .filter((row: any) => String(row.expenseDate || "").startsWith(monthKey))
        .reduce((sum: number, row: any) => sum + Number(row.amount || 0), 0),
    };
  }, [expenses, filtered]);

  const setField = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAdd = async () => {
    try {
      await addExpense({
        storeId: Number(storeId),
        ...form,
        amount: Number(form.amount),
      }).unwrap();
      setForm(emptyForm());
      refetch();
    } catch (err: any) {
      alert(mutationError(err, "Could not add expense"));
    }
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setEditForm({
      expenseDate: String(row.expenseDate || todayIso()).slice(0, 10),
      category: row.category || "Other",
      title: row.title || "",
      amount: String(row.amount ?? ""),
      paymentMethod: row.paymentMethod || "Cash",
      note: row.note || "",
    });
  };

  const handleUpdate = async () => {
    if (!editing) return;
    try {
      await updateExpense({
        id: editing.id,
        storeId: Number(storeId),
        ...editForm,
        amount: Number(editForm.amount),
      }).unwrap();
      setEditing(null);
      refetch();
    } catch (err: any) {
      alert(mutationError(err, "Could not update expense"));
    }
  };

  const handleDelete = async (row: any) => {
    if (!window.confirm(`Delete expense "${row.title}"?`)) return;
    try {
      await deleteExpense(row.id).unwrap();
      refetch();
    } catch (err: any) {
      alert(mutationError(err, "Could not delete expense"));
    }
  };

  if (!storeId) {
    return <p className="p-4">Store ID required. Open Expense sheet from a store login.</p>;
  }

  return (
    <div className="max-w-7xl mx-auto px-3 md:px-4 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 my-4 pb-4 border-b border-default-200">
        <div>
          <p className="text-xs text-default-500 mb-0.5">Store / Billing</p>
          <h2 className="text-2xl font-bold text-foreground">Expense sheet</h2>
          <p className="text-sm text-default-500 mt-0.5">
            Record store expenses such as rent, salary, electricity, and supplies
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="flat" onPress={() => navigate("/Billing/Overview")} size="md">
            Overview
          </Button>
          <Button variant="flat" onPress={() => navigate("/Billing/List")} size="md">
            Bills
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <Card className="shadow-sm">
          <CardBody>
            <p className="text-xs text-default-500 m-0">This month</p>
            <p className="text-xl font-bold m-0">{formatMoney(totals.month)}</p>
          </CardBody>
        </Card>
        <Card className="shadow-sm">
          <CardBody>
            <p className="text-xs text-default-500 m-0">Showing</p>
            <p className="text-xl font-bold m-0">{formatMoney(totals.shown)}</p>
          </CardBody>
        </Card>
        <Card className="shadow-sm">
          <CardBody>
            <p className="text-xs text-default-500 m-0">All expenses</p>
            <p className="text-xl font-bold m-0">{formatMoney(totals.all)}</p>
          </CardBody>
        </Card>
      </div>

      <Card className="shadow-sm mb-4">
        <CardBody className="gap-3">
          <h3 className="font-semibold m-0">Add expense</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            <Input
              type="date"
              label="Date"
              value={form.expenseDate}
              onChange={(e) => setField("expenseDate", e.target.value)}
            />
            <Select
              label="Category"
              selectedKeys={[form.category]}
              onSelectionChange={(keys) =>
                setField("category", String(Array.from(keys)[0] || "Other"))
              }
            >
              {CATEGORIES.map((item) => (
                <SelectItem key={item}>{item}</SelectItem>
              ))}
            </Select>
            <Input
              label="Title"
              placeholder="e.g. Shop rent April"
              value={form.title}
              onChange={(e) => setField("title", e.target.value)}
            />
            <Input
              type="number"
              label="Amount (₹)"
              min={0}
              value={form.amount}
              onChange={(e) => setField("amount", e.target.value)}
            />
            <Select
              label="Paid by"
              selectedKeys={[form.paymentMethod]}
              onSelectionChange={(keys) =>
                setField("paymentMethod", String(Array.from(keys)[0] || "Cash"))
              }
            >
              {PAYMENT_METHODS.map((item) => (
                <SelectItem key={item}>{item}</SelectItem>
              ))}
            </Select>
            <Input
              label="Note"
              placeholder="Optional details"
              value={form.note}
              onChange={(e) => setField("note", e.target.value)}
            />
          </div>
          <div>
            <Button color="primary" onPress={handleAdd} isLoading={adding}>
              Add expense
            </Button>
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-3">
        <Input
          className="max-w-sm"
          label="Search"
          labelPlacement="outside"
          placeholder="Search title, note, or category…"
          value={search}
          onValueChange={setSearch}
          isClearable
        />
        <Select
          className="max-w-xs"
          label="Category"
          labelPlacement="outside"
          selectedKeys={[categoryFilter]}
          onSelectionChange={(keys) =>
            setCategoryFilter(String(Array.from(keys)[0] || "all"))
          }
        >
          <SelectItem key="all">All categories</SelectItem>
          {CATEGORIES.map((item) => (
            <SelectItem key={item}>{item}</SelectItem>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <p className="p-4">Loading...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-default-300 bg-content1 p-10 text-center">
          <p className="text-default-500 m-0">
            {expenses.length === 0
              ? "No expenses yet. Add your first expense above."
              : "No expenses match your filters."}
          </p>
        </div>
      ) : (
        <Table aria-label="Store expenses">
          <TableHeader>
            <TableColumn>Date</TableColumn>
            <TableColumn>Category</TableColumn>
            <TableColumn>Title</TableColumn>
            <TableColumn>Amount</TableColumn>
            <TableColumn>Paid by</TableColumn>
            <TableColumn>Note</TableColumn>
            <TableColumn>Actions</TableColumn>
          </TableHeader>
          <TableBody>
            {filtered.map((row: any) => (
              <TableRow key={row.id}>
                <TableCell>{formatDate(row.expenseDate)}</TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat" color={CATEGORY_COLORS[row.category] || "default"}>
                    {row.category}
                  </Chip>
                </TableCell>
                <TableCell>{row.title}</TableCell>
                <TableCell className="font-semibold">{formatMoney(Number(row.amount))}</TableCell>
                <TableCell>{row.paymentMethod || "Cash"}</TableCell>
                <TableCell className="max-w-[220px] truncate">{row.note || "—"}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button size="sm" variant="flat" onPress={() => openEdit(row)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      color="danger"
                      variant="light"
                      isLoading={deleting}
                      onPress={() => handleDelete(row)}
                    >
                      Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Modal isOpen={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <ModalContent>
          <ModalHeader>Edit expense</ModalHeader>
          <ModalBody className="gap-3">
            <Input
              type="date"
              label="Date"
              value={editForm.expenseDate}
              onChange={(e) => setEditForm((prev) => ({ ...prev, expenseDate: e.target.value }))}
            />
            <Select
              label="Category"
              selectedKeys={[editForm.category]}
              onSelectionChange={(keys) =>
                setEditForm((prev) => ({
                  ...prev,
                  category: String(Array.from(keys)[0] || "Other"),
                }))
              }
            >
              {CATEGORIES.map((item) => (
                <SelectItem key={item}>{item}</SelectItem>
              ))}
            </Select>
            <Input
              label="Title"
              value={editForm.title}
              onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
            />
            <Input
              type="number"
              label="Amount (₹)"
              min={0}
              value={editForm.amount}
              onChange={(e) => setEditForm((prev) => ({ ...prev, amount: e.target.value }))}
            />
            <Select
              label="Paid by"
              selectedKeys={[editForm.paymentMethod]}
              onSelectionChange={(keys) =>
                setEditForm((prev) => ({
                  ...prev,
                  paymentMethod: String(Array.from(keys)[0] || "Cash"),
                }))
              }
            >
              {PAYMENT_METHODS.map((item) => (
                <SelectItem key={item}>{item}</SelectItem>
              ))}
            </Select>
            <Textarea
              label="Note"
              minRows={2}
              value={editForm.note}
              onChange={(e) => setEditForm((prev) => ({ ...prev, note: e.target.value }))}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={() => setEditing(null)}>
              Cancel
            </Button>
            <Button color="primary" onPress={handleUpdate} isLoading={updating}>
              Save
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default ExpenseSheet;
