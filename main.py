import csv
import random


MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]


def monthly_random_finances(min_value, max_value):
    """Create random income, expense, and savings values for each month."""
    finances = []
    for month in MONTHS:
        income = random.randint(min_value, max_value)
        expense = random.randint(min_value, max_value)
        finances.append({
            "month": month,
            "income": income,
            "expense": expense,
            "savings": income - expense,
        })
    return finances


def ask_for_amount(prompt, default):
    """Prompt until the user enters a non-negative whole number."""
    while True:
        value = input(prompt).strip()
        if not value:
            return default
        try:
            number = int(value)
        except ValueError:
            print("Please enter a whole number.")
            continue
        if number < 0:
            print("Please enter a non-negative number.")
            continue
        return number


def get_range():
    """Ask for a valid minimum and maximum."""
    while True:
        minimum = ask_for_amount("Minimum [10]: ", 10)
        maximum = ask_for_amount("Maximum [5000]: ", 5000)
        if minimum <= maximum:
            return minimum, maximum
        print("The minimum cannot be higher than the maximum. Please try again.")


def format_usd(amount):
    """Format a number as USD, placing a negative sign before the symbol."""
    if amount < 0:
        return f"-${abs(amount):,.2f}"
    return f"${amount:,.2f}"


def print_report(finances):
    """Print the monthly table and annual summary."""
    print()
    print(f"{'Month':<12}{'Income':>14}{'Expense':>14}{'Savings':>14}")
    print("-" * 54)
    for row in finances:
        print(
            f"{row['month']:<12}"
            f"{format_usd(row['income']):>14}"
            f"{format_usd(row['expense']):>14}"
            f"{format_usd(row['savings']):>14}"
        )

    total_income = sum(row["income"] for row in finances)
    total_expense = sum(row["expense"] for row in finances)
    total_savings = sum(row["savings"] for row in finances)
    highest = max(row["savings"] for row in finances)
    lowest = min(row["savings"] for row in finances)
    highest_months = ", ".join(
        row["month"] for row in finances if row["savings"] == highest
    )
    lowest_months = ", ".join(
        row["month"] for row in finances if row["savings"] == lowest
    )

    print("-" * 54)
    print(f"Total income:   {format_usd(total_income)}")
    print(f"Total expense:  {format_usd(total_expense)}")
    print(f"Total savings:  {format_usd(total_savings)}")
    print(f"Highest savings: {format_usd(highest)} ({highest_months})")
    print(f"Lowest savings:  {format_usd(lowest)} ({lowest_months})")


def save_csv(finances, filename="finances.csv"):
    """Save monthly values to a CSV file."""
    with open(filename, "w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(
            csv_file, fieldnames=["month", "income", "expense", "savings"]
        )
        writer.writeheader()
        writer.writerows(finances)


def main():
    minimum, maximum = get_range()
    finances = monthly_random_finances(minimum, maximum)
    print_report(finances)
    save_csv(finances)
    print("\nMonthly data saved to finances.csv")


if __name__ == "__main__":
    main()
