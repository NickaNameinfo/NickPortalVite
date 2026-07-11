import React from "react";
import { Button, Card, CardBody, Input } from "@nextui-org/react";
import { useNavigate } from "react-router-dom";
import { createBaseQuery } from "../../../utils/baseQuery.mjs";

const EmployeeLogin = () => {
  const navigate = useNavigate();
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const onLogin = async () => {
    setLoading(true);
    try {
      const baseQuery = createBaseQuery();
      const res: any = await baseQuery({ url: "/one-day/employee/login", method: "POST", body: { phone, password } }, {} as any, {} as any);
      if (res.error) throw new Error(res.error?.data?.message || "Login failed");
      localStorage.setItem("employeeToken", res.data.token);
      localStorage.setItem("employeeData", JSON.stringify(res.data.data));
      navigate("/employee/orders");
    } catch (e: any) {
      alert(e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <Card className="w-full max-w-md">
        <CardBody className="gap-4 p-6">
          <h1 className="text-xl font-bold text-center">Delivery Employee Login</h1>
          <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button color="primary" onPress={onLogin} isLoading={loading} className="w-full">Login</Button>
        </CardBody>
      </Card>
    </div>
  );
};

export default EmployeeLogin;
