import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Satellite, Building2, Briefcase } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCreateMeasurement } from "@/hooks/use-measurements";
import { api } from "@shared/routes";

type FormValues = z.infer<typeof api.measurements.create.input>;

export function MeasurementForm({ onSuccess }: { onSuccess?: (id: number) => void }) {
  const { mutate: createMeasurement, isPending } = useCreateMeasurement();

  const form = useForm<FormValues>({
    resolver: zodResolver(api.measurements.create.input),
    defaultValues: {
      address: "",
      jobId: "",
    },
  });

  const onSubmit = (data: FormValues) => {
    createMeasurement(data, {
      onSuccess: (result) => {
        form.reset();
        if (onSuccess) onSuccess(result.id);
      },
    });
  };

  return (
    <Card className="shadow-soft border-border/60 overflow-hidden relative">
      <div className="absolute top-0 right-0 p-32 bg-primary/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Satellite className="w-5 h-5 text-primary" />
          Automated Measurement
        </CardTitle>
        <CardDescription>
          Launch from ServiceM8 Job Card to instantly measure a property's roof using Google Solar API.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 relative z-10">
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Property Address</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        placeholder="123 Main St, Springfield, IL" 
                        className="pl-9 bg-background/50 h-11"
                        {...field} 
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="jobId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ServiceM8 Job ID (Optional)</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        placeholder="e.g. JOB-4829" 
                        className="pl-9 bg-background/50 h-11"
                        {...field} 
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button 
              type="submit" 
              className="w-full h-12 text-base shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 transition-all duration-300 gap-2"
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin" />
                  Analyzing Property...
                </>
              ) : (
                <>
                  <Satellite className="w-5 h-5" />
                  Measure Roof
                </>
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
