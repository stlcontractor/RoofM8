import { getUncachableStripeClient } from '../server/stripeClient';

async function createProducts() {
  try {
    const stripe = await getUncachableStripeClient();

    console.log('Creating Skywalk roof measurement product...');

    const existingProducts = await stripe.products.search({ 
      query: "name:'Roof Measurement' AND active:'true'" 
    });
    
    if (existingProducts.data.length > 0) {
      console.log('Roof Measurement product already exists.');
      console.log(`Product ID: ${existingProducts.data[0].id}`);
      const prices = await stripe.prices.list({ product: existingProducts.data[0].id, active: true });
      prices.data.forEach(p => {
        console.log(`  Price: $${(p.unit_amount || 0) / 100} (${p.id})`);
      });
      return;
    }

    const product = await stripe.products.create({
      name: 'Roof Measurement',
      description: 'Satellite-based roof measurement report with area breakdown, pitch analysis, and materials estimate. Powered by Skywalk.',
      metadata: {
        type: 'one_time_measurement',
      },
    });
    console.log(`Created product: ${product.name} (${product.id})`);

    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: 5000,
      currency: 'usd',
    });
    console.log(`Created price: $50.00 one-time (${price.id})`);

    console.log('Done! Product and price created successfully.');
    
  } catch (error: any) {
    console.error('Error creating products:', error.message);
    process.exit(1);
  }
}

createProducts();
