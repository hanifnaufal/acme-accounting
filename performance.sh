#!/bin/bash

# Array to store successful processing times
processing_times=()

echo "Starting performance test with 10 report generations..."

# Run 10 times
for i in {1..10}; do
    echo "Run $i: Starting report generation..."

    # Start report generation
    post_response=$(curl -s -X POST http://localhost:3000/api/v1/reports)
    if [ $? -ne 0 ]; then
        echo "Run $i: Failed to start report generation (curl error)"
        continue
    fi

    echo "Run $i: Report generation started, polling status..."

    # Poll status until finished or failed (max 60 attempts = 60 seconds)
    attempt=0
    max_attempts=60

    while [ $attempt -lt $max_attempts ]; do
        sleep 1

        get_response=$(curl -s http://localhost:3000/api/v1/reports)
        if [ $? -ne 0 ]; then
            echo "Run $i: Failed to get status (curl error)"
            break
        fi

        # Parse status and processingTime using python
        status=$(echo "$get_response" | python3 -c 'import sys, json; data=json.load(sys.stdin); print(data.get("status", "error"))' 2>/dev/null)
        processing_time=$(echo "$get_response" | python3 -c 'import sys, json; data=json.load(sys.stdin); print(data.get("processingTime", "null"))' 2>/dev/null)

        if [ "$status" = "finished" ]; then
            if [ "$processing_time" != "null" ] && [ "$processing_time" != "" ]; then
                processing_times+=($processing_time)
                echo "Run $i: Completed successfully in ${processing_time}s"
            else
                echo "Run $i: Finished but no processing time available"
            fi
            break
        elif [ "$status" = "failed" ]; then
            echo "Run $i: Report generation failed"
            break
        fi

        attempt=$((attempt + 1))
        if [ $attempt -eq $max_attempts ]; then
            echo "Run $i: Timeout waiting for completion"
            break
        fi
    done
done

# Calculate statistics if we have successful runs
if [ ${#processing_times[@]} -eq 0 ]; then
    echo "No successful runs to calculate statistics"
    exit 1
fi

echo ""
echo "Performance Results (${#processing_times[@]} successful runs):"

# Calculate min, max, and average
min=${processing_times[0]}
max=${processing_times[0]}
sum=0

for t in "${processing_times[@]}"; do
    # Use bc for floating point comparisons
    if (( $(echo "$t < $min" | bc -l) )); then
        min=$t
    fi
    if (( $(echo "$t > $max" | bc -l) )); then
        max=$t
    fi
    sum=$(echo "$sum + $t" | bc -l)
done

avg=$(echo "scale=6; $sum / ${#processing_times[@]}" | bc -l)

# Output results
echo "Minimum processing time: ${min}s"
echo "Maximum processing time: ${max}s"
echo "Average processing time: ${avg}s"
