// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_discount.dart';
import 'money.dart';
import 'mouth_area.dart';
import 'plan_choice.dart';
import 'plan_item_action.dart';
import 'plan_item_booking.dart';
import 'plan_item_charged.dart';
import 'plan_item_consent.dart';
import 'plan_item_state.dart';
import 'service_price_source.dart';
import 'tooth_number.dart';
import 'treatment_per.dart';

part 'plan_item.g.dart';

@JsonSerializable()
class PlanItem {
  const PlanItem({
    required this.allowed,
    required this.appointment,
    required this.area,
    required this.charged,
    required this.choice,
    required this.consent,
    required this.count,
    required this.doneOn,
    required this.id,
    required this.minutes,
    required this.name,
    required this.per,
    required this.phase,
    required this.plain,
    required this.recordIds,
    required this.serviceId,
    required this.state,
    required this.teeth,
    required this.unaccepted,
    this.discount,
    this.net,
    this.partValue,
    this.priceSource,
    this.unitPrice,
  });

  factory PlanItem.fromJson(Map<String, Object?> json) =>
      _$PlanItemFromJson(json);

  final List<PlanItemAction> allowed;
  @JsonKey(includeIfNull: true)
  final PlanItemBooking? appointment;
  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  @JsonKey(includeIfNull: true)
  final PlanItemCharged? charged;
  @JsonKey(includeIfNull: true)
  final PlanChoice? choice;
  @JsonKey(includeIfNull: true)
  final PlanItemConsent? consent;
  final int count;
  @JsonKey(includeIfNull: false)
  final InvoiceDiscount? discount;
  @JsonKey(includeIfNull: true)
  final String? doneOn;
  final String id;
  final int minutes;
  final String name;
  @JsonKey(includeIfNull: false)
  final Money? net;

  /// The name has been replaced because it contains a keyword. Original name: `part`.
  @JsonKey(includeIfNull: false, name: 'part')
  final Money? partValue;
  final TreatmentPer per;
  final int phase;
  final String plain;
  @JsonKey(includeIfNull: false)
  final ServicePriceSource? priceSource;
  final List<String> recordIds;
  final String serviceId;
  final PlanItemState state;
  final List<ToothNumber> teeth;
  final bool unaccepted;
  @JsonKey(includeIfNull: false)
  final Money? unitPrice;

  Map<String, Object?> toJson() => _$PlanItemToJson(this);
}
