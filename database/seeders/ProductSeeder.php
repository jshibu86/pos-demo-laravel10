<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $items = [
            'Tea' => 20, 'Coffee' => 30, 'Cold Coffee' => 80, 'Cold Drink' => 40,
            'Water Bottle' => 20, 'Samosa' => 15, 'Veg Puff' => 25, 'Sandwich' => 60,
            'Veg Burger' => 90, 'Pizza Slice' => 70, 'French Fries' => 60, 'Brownie' => 50,
        ];

        foreach ($items as $name => $price) {
            Product::updateOrCreate(['name' => $name], ['price' => $price]);
        }
    }
}
