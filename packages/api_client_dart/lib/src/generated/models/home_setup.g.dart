// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_setup.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeSetup _$HomeSetupFromJson(Map<String, dynamic> json) => HomeSetup(
  appointmentType: json['appointmentType'] as bool,
  doctor: json['doctor'] as bool,
  hours: json['hours'] as bool,
  missingRates: (json['missingRates'] as List<dynamic>)
      .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
  pricedService: json['pricedService'] as bool,
  rates: json['rates'] as bool,
);

Map<String, dynamic> _$HomeSetupToJson(HomeSetup instance) => <String, dynamic>{
  'appointmentType': instance.appointmentType,
  'doctor': instance.doctor,
  'hours': instance.hours,
  'missingRates': instance.missingRates,
  'pricedService': instance.pricedService,
  'rates': instance.rates,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
