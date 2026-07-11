import React from "react";
import {
  Button,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Chip,
  Switch,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
  Select,
  SelectItem,
  useDisclosure,
} from "@nextui-org/react";
import { getCookie } from "../../JsFiles/CommonFunction.mjs";
import {
  useGetOneDayEmployeesQuery,
  useCreateOneDayEmployeeMutation,
  useUpdateOneDayEmployeeMutation,
  useTrashOneDayEmployeeMutation,
  useToggleEmployeeDutyMutation,
} from "./Service.mjs";

const PAY_TYPES = [
  { key: "hourly", label: "Hour based" },
  { key: "per_order", label: "Order based" },
  { key: "per_km", label: "KM based" },
  { key: "monthly", label: "Monthly based" },
] as const;

type PayType = (typeof PAY_TYPES)[number]["key"];

type EmployeeForm = {
  name: string;
  phone: string;
  email: string;
  password: string;
  vehicleType: string;
  payType: PayType;
  payRate: string;
  petrolPrice: string;
  isWorking: boolean;
};

const EMPTY_FORM: EmployeeForm = {
  name: "",
  phone: "",
  email: "",
  password: "",
  vehicleType: "",
  payType: "per_order",
  payRate: "",
  petrolPrice: "",
  isWorking: true,
};

function normalizePayType(value: unknown): PayType {
  const v = String(value || "").toLowerCase();
  if (v === "hour" || v === "hourly" || v === "hour_based") return "hourly";
  if (v === "order" || v === "per_order" || v === "order_based") return "per_order";
  if (v === "km" || v === "per_km" || v === "km_based") return "per_km";
  if (v === "month" || v === "monthly" || v === "monthly_based") return "monthly";
  return "per_order";
}

function payTypeLabel(value: unknown) {
  const key = normalizePayType(value);
  return PAY_TYPES.find((p) => p.key === key)?.label || "—";
}

function payRateLabel(payType: PayType) {
  if (payType === "hourly") return "Rate per hour (₹)";
  if (payType === "per_order") return "Rate per order (₹)";
  if (payType === "per_km") return "Rate per km (₹)";
  return "Monthly salary (₹)";
}

function formatPayRate(employee: any) {
  const rate = employee?.payRate ?? employee?.pricingAmount ?? employee?.payAmount;
  if (rate == null || rate === "") return "—";
  const type = normalizePayType(employee?.payType ?? employee?.pricingType);
  const suffix =
    type === "hourly"
      ? "/hr"
      : type === "monthly"
        ? "/mo"
        : type === "per_km"
          ? "/km"
          : "/order";
  const base = `₹${rate}${suffix}`;
  if (type === "per_km") {
    const petrol = employee?.petrolPrice ?? employee?.petrol_price;
    if (petrol != null && petrol !== "") {
      return `${base} · Petrol ₹${petrol}/L`;
    }
  }
  return base;
}

function isWorkingStatus(status: unknown) {
  return status !== "inactive" && status !== "trashed";
}

const EmployeesList = () => {
  const storeId = getCookie("storeId");
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [editId, setEditId] = React.useState<number | null>(null);
  const [form, setForm] = React.useState<EmployeeForm>(EMPTY_FORM);
  const { data, refetch } = useGetOneDayEmployeesQuery({ storeId }, { skip: !storeId });
  const [createEmp] = useCreateOneDayEmployeeMutation();
  const [updateEmp] = useUpdateOneDayEmployeeMutation();
  const [trashEmp] = useTrashOneDayEmployeeMutation();
  const [toggleDuty] = useToggleEmployeeDutyMutation();
  const employees = data?.data || [];

  const setField = <K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const openAdd = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    onOpen();
  };

  const openEdit = (e: any) => {
    setEditId(e.id);
    setForm({
      name: e.name || "",
      phone: e.phone || "",
      email: e.email || "",
      password: "",
      vehicleType: e.vehicleType || "",
      payType: normalizePayType(e.payType ?? e.pricingType),
      payRate: String(e.payRate ?? e.pricingAmount ?? e.payAmount ?? ""),
      petrolPrice: String(e.petrolPrice ?? e.petrol_price ?? ""),
      isWorking: isWorkingStatus(e.status),
    });
    onOpen();
  };

  const buildPayload = () => ({
    name: form.name.trim(),
    phone: form.phone.trim(),
    email: form.email.trim(),
    password: form.password,
    vehicleType: form.vehicleType.trim(),
    payType: form.payType,
    payRate: form.payRate ? Number(form.payRate) : 0,
    petrolPrice:
      form.payType === "per_km" && form.petrolPrice
        ? Number(form.petrolPrice)
        : null,
    status: form.isWorking ? "active" : "inactive",
    storeId,
  });

  const onSave = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      alert("Name and phone are required.");
      return;
    }
    if (!editId && !form.password) {
      alert("Password required");
      return;
    }
    if (form.payType === "per_km" && !form.payRate) {
      alert("Please enter rate per km.");
      return;
    }
    if (form.payType === "per_km" && !form.petrolPrice) {
      alert("Please enter petrol price for km-based pay.");
      return;
    }

    try {
      const payload = buildPayload();
      if (editId) {
        const updatePayload = { ...payload };
        if (!updatePayload.password) delete (updatePayload as { password?: string }).password;
        await updateEmp({ id: editId, ...updatePayload }).unwrap();
      } else {
        await createEmp(payload).unwrap();
      }
      onClose();
      refetch();
    } catch (err: any) {
      alert(err?.data?.message || "Failed");
    }
  };

  return (
    <div className="p-4">
      <div className="flex justify-between mb-4">
        <h1 className="text-2xl font-bold">Delivery Employees</h1>
        <Button color="primary" onPress={openAdd}>
          Add employee
        </Button>
      </div>
      <Table aria-label="Employees">
        <TableHeader>
          <TableColumn>Name</TableColumn>
          <TableColumn>Phone</TableColumn>
          <TableColumn>Vehicle</TableColumn>
          <TableColumn>Pay model</TableColumn>
          <TableColumn>Pay rate</TableColumn>
          <TableColumn>On duty</TableColumn>
          <TableColumn>Working</TableColumn>
          <TableColumn>Actions</TableColumn>
        </TableHeader>
        <TableBody emptyContent="No employees">
          {employees.map((e: any) => (
            <TableRow key={e.id}>
              <TableCell>{e.name}</TableCell>
              <TableCell>{e.phone}</TableCell>
              <TableCell>{e.vehicleType || "—"}</TableCell>
              <TableCell>{payTypeLabel(e.payType ?? e.pricingType)}</TableCell>
              <TableCell>{formatPayRate(e)}</TableCell>
              <TableCell>
                <Switch
                  isSelected={!!e.isOnDuty}
                  isDisabled={!isWorkingStatus(e.status)}
                  onValueChange={async (v) => {
                    await toggleDuty({ id: e.id, isOnDuty: v });
                    refetch();
                  }}
                />
              </TableCell>
              <TableCell>
                <Chip size="sm" color={isWorkingStatus(e.status) ? "success" : "default"}>
                  {isWorkingStatus(e.status) ? "Working" : "Not working"}
                </Chip>
              </TableCell>
              <TableCell className="gap-2 flex">
                <Button size="sm" variant="flat" onPress={() => openEdit(e)}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  color="danger"
                  variant="light"
                  onPress={async () => {
                    if (confirm("Trash employee?")) {
                      await trashEmp(e.id);
                      refetch();
                    }
                  }}
                >
                  Trash
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalContent>
          <ModalHeader>{editId ? "Edit" : "Add"} employee</ModalHeader>
          <ModalBody className="gap-3">
            <Input
              label="Name"
              isRequired
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
            />
            <Input
              label="Phone"
              isRequired
              value={form.phone}
              onChange={(e) => setField("phone", e.target.value)}
            />
            <Input
              label="Email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              value={form.password}
              onChange={(e) => setField("password", e.target.value)}
              placeholder={editId ? "Leave blank to keep" : ""}
            />
            <Input
              label="Vehicle type"
              placeholder="e.g. Bike, Car"
              value={form.vehicleType}
              onChange={(e) => setField("vehicleType", e.target.value)}
            />

            <Select
              label="Pay model"
              selectedKeys={[form.payType]}
              onSelectionChange={(keys) => {
                const selected = String([...keys][0] || "per_order") as PayType;
                setField("payType", normalizePayType(selected));
              }}
            >
              {PAY_TYPES.map((type) => (
                <SelectItem key={type.key}>{type.label}</SelectItem>
              ))}
            </Select>

            <Input
              type="number"
              min={0}
              label={payRateLabel(form.payType)}
              placeholder="Enter amount"
              value={form.payRate}
              onChange={(e) => setField("payRate", e.target.value)}
            />

            {form.payType === "per_km" && (
              <Input
                type="number"
                min={0}
                step="0.01"
                label="Petrol price (₹ per liter)"
                placeholder="e.g. 105"
                description="Fuel price used to calculate km-based delivery pay."
                value={form.petrolPrice}
                onChange={(e) => setField("petrolPrice", e.target.value)}
              />
            )}

            <div className="flex items-center justify-between rounded-lg bg-default-50 p-3">
              <div>
                <p className="font-medium">Working status</p>
                <p className="text-sm text-default-500">
                  Turn off if the employee is not currently employed.
                </p>
              </div>
              <Switch
                isSelected={form.isWorking}
                onValueChange={(v) => setField("isWorking", v)}
              >
                {form.isWorking ? "Working" : "Not working"}
              </Switch>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={onClose}>
              Cancel
            </Button>
            <Button color="primary" onPress={onSave}>
              Save
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default EmployeesList;
